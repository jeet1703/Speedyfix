package com.speedyfixautosales.store.admin;

import com.speedyfixautosales.store.account.CustomerService;
import com.speedyfixautosales.store.vehicle.LookupLog;
import com.speedyfixautosales.store.vehicle.Vehicle;
import com.speedyfixautosales.store.vehicle.VehicleService;
import java.time.Instant;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Plates shoppers checked on the site in the last 40 days, newest first, for staff. A search is linked to a shopper only
 * when they were signed in; everyone else is anonymous. Every route needs a staff session (AdminWebConfig).
 */
@RestController
@RequestMapping("/api/admin/reg-searches")
public class AdminRegSearchController {

    static final int SHOWN = 1000;

    private final LookupLog lookups;
    private final VehicleService vehicles;
    private final CustomerService customers;

    public AdminRegSearchController(LookupLog lookups, VehicleService vehicles, CustomerService customers) {
        this.lookups = lookups;
        this.vehicles = vehicles;
        this.customers = customers;
    }

    /** vehicle is null for plates that weren't recognised; customerName and customerEmail are null for guests. */
    public record Row(Instant at, String registration, String vehicle, boolean matched, String customerName,
                      String customerEmail) {
    }

    @GetMapping
    public List<Row> recent() {
        Map<String, String> vehicleNames = new HashMap<>();
        Map<String, CustomerService.Customer> people = new HashMap<>();
        return lookups.recent(SHOWN).stream().map(e -> {
            String vehicle = e.vehicleId() == null ? null : vehicleNames.computeIfAbsent(e.vehicleId(),
                    id -> vehicles.findById(id).map(v -> v.displayName() + ", " + v.engine()).orElse(id));
            CustomerService.Customer c = e.customerId() == null ? null : people.computeIfAbsent(e.customerId(), this::customer);
            return new Row(e.at(), e.registration(), vehicle, e.matched(), c == null ? null : c.name(), c == null ? null : c.email());
        }).toList();
    }

    private CustomerService.Customer customer(String id) {
        try {
            return customers.get(id);
        } catch (RuntimeException e) {
            return null; // the account has since been deleted
        }
    }
}
