package com.speedyfixautosales.store.web;

import com.speedyfixautosales.store.account.CustomerAuthService;
import com.speedyfixautosales.store.admin.AdminAuthInterceptor;
import com.speedyfixautosales.store.catalog.CatalogService;
import com.speedyfixautosales.store.common.NotFoundException;
import com.speedyfixautosales.store.vehicle.LookupLog;
import com.speedyfixautosales.store.vehicle.Vehicle;
import com.speedyfixautosales.store.vehicle.VehicleService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.util.List;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/vehicles")
public class VehicleController {

    private final VehicleService vehicles;
    private final CatalogService catalog;
    private final LookupLog log;
    private final CustomerAuthService accounts;

    public VehicleController(VehicleService vehicles, CatalogService catalog, LookupLog log, CustomerAuthService accounts) {
        this.vehicles = vehicles;
        this.catalog = catalog;
        this.log = log;
        this.accounts = accounts;
    }

    public record LookupRequest(@NotBlank(message = "Enter your registration number.") @Size(max = 10) String registration) {
    }

    public record LookupResponse(Vehicle vehicle, long fittingParts) {
    }

    @PostMapping("/lookup")
    public LookupResponse lookUp(@Valid @RequestBody LookupRequest request, HttpServletRequest http) {
        String plate = VehicleService.plate(request.registration());
        // A signed-in shopper's searches are linked to their account, so staff can see who looked for what.
        String customerId = accounts.customerId(AdminAuthInterceptor.bearerToken(http)).orElse(null);
        Vehicle vehicle;
        try {
            vehicle = vehicles.lookUp(request.registration());
        } catch (NotFoundException e) {
            log.record(plate, null, false, customerId);
            throw e;
        }
        long fitting = catalog.countFitting(vehicle.id());
        log.record(plate, vehicle.id(), fitting > 0, customerId);
        return new LookupResponse(vehicle, fitting);
    }

    @GetMapping
    public List<Vehicle> all() {
        return vehicles.all();
    }
}
