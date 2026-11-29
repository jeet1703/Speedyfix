package com.speedyfixautosales.store.vehicle;

import java.sql.Timestamp;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayDeque;
import java.util.Deque;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/**
 * Shoppers' plate lookups, for the admin dashboard and the Reg Searches page: when, the plate they typed, which vehicle
 * (if recognised), whether any part fitted, and their account if they were signed in. In the lookup_log table with the
 * "postgres" profile, otherwise in memory. Entries older than 40 days are dropped (the privacy policy says so).
 */
@Component
public class LookupLog {

    static final Duration KEEP = Duration.ofDays(40);
    static final int MAX_ENTRIES = 50_000;

    /** registration and customerId may be null (older rows; shoppers who weren't signed in). */
    public record Entry(Instant at, String registration, String vehicleId, boolean matched, String customerId) {
    }

    private final Deque<Entry> entries = new ArrayDeque<>();
    /** Null without the database. */
    private final JdbcTemplate jdbc;

    public LookupLog(ObjectProvider<JdbcTemplate> jdbc) {
        this.jdbc = jdbc.getIfAvailable();
    }

    /**
     * @param registration the plate as typed, tidied (AB12 CDE)
     * @param vehicleId null when the plate wasn't recognised
     * @param customerId the signed-in shopper, or null
     */
    public synchronized void record(String registration, String vehicleId, boolean matched, String customerId) {
        if (jdbc != null) {
            jdbc.update("INSERT INTO lookup_log (registration, vehicle_id, matched, customer_id) VALUES (?, ?, ?, ?)",
                    registration, vehicleId, matched, customerId);
            return;
        }
        Instant now = Instant.now();
        entries.addLast(new Entry(now, registration, vehicleId, matched, customerId));
        while (entries.size() > MAX_ENTRIES || (!entries.isEmpty() && entries.peekFirst().at().isBefore(now.minus(KEEP)))) {
            entries.removeFirst();
        }
    }

    @Scheduled(fixedDelayString = "PT6H")
    void removeOld() {
        if (jdbc != null) {
            jdbc.update("DELETE FROM lookup_log WHERE looked_up < ?", Timestamp.from(Instant.now().minus(KEEP)));
        }
    }

    public synchronized long countSince(Instant since) {
        if (jdbc != null) {
            return jdbc.queryForObject("SELECT count(*) FROM lookup_log WHERE looked_up >= ?", Long.class, Timestamp.from(since));
        }
        return entries.stream().filter(e -> !e.at().isBefore(since)).count();
    }

    public synchronized long noMatchSince(Instant since) {
        if (jdbc != null) {
            return jdbc.queryForObject("SELECT count(*) FROM lookup_log WHERE NOT matched AND looked_up >= ?", Long.class,
                    Timestamp.from(since));
        }
        return entries.stream().filter(e -> !e.matched() && !e.at().isBefore(since)).count();
    }

    /** Vehicle id to number of lookups with no fitting stock, most searched first. Unrecognised plates use the key null. */
    public synchronized Map<String, Long> noMatchByVehicle(Instant since) {
        Map<String, Long> sorted = new LinkedHashMap<>();
        if (jdbc != null) {
            jdbc.query("""
                    SELECT vehicle_id, count(*) AS n FROM lookup_log WHERE NOT matched AND looked_up >= ?
                    GROUP BY vehicle_id ORDER BY n DESC""",
                    rs -> {
                        sorted.put(rs.getString("vehicle_id"), rs.getLong("n"));
                    }, Timestamp.from(since));
            return sorted;
        }
        Map<String, Long> counts = entries.stream()
                .filter(e -> !e.matched() && !e.at().isBefore(since))
                .collect(Collectors.groupingBy(e -> e.vehicleId() == null ? "" : e.vehicleId(), Collectors.counting()));
        counts.entrySet().stream()
                .sorted(Map.Entry.<String, Long>comparingByValue().reversed())
                .forEach(e -> sorted.put(e.getKey().isEmpty() ? null : e.getKey(), e.getValue()));
        return sorted;
    }

    /** The most recent lookups that kept their plate, newest first (rows from before plates were kept are left out). */
    public synchronized List<Entry> recent(int limit) {
        if (jdbc != null) {
            return jdbc.query("SELECT looked_up, registration, vehicle_id, matched, customer_id FROM lookup_log WHERE registration IS NOT NULL ORDER BY looked_up DESC LIMIT ?",
                    (rs, row) -> new Entry(rs.getTimestamp("looked_up").toInstant(), rs.getString("registration"),
                            rs.getString("vehicle_id"), rs.getBoolean("matched"), rs.getString("customer_id")),
                    limit);
        }
        List<Entry> newest = new java.util.ArrayList<>();
        entries.descendingIterator().forEachRemaining(e -> {
            if (e.registration() != null && newest.size() < limit) newest.add(e);
        });
        return newest;
    }
}
