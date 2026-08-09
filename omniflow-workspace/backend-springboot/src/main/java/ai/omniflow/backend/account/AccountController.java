package ai.omniflow.backend.account;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/accounts")
public class AccountController {

    private final AccountRepository repository;

    public AccountController(AccountRepository repository) {
        this.repository = repository;
    }

    @GetMapping
    public List<Account> list() {
        return repository.findAll();
    }

    @PostMapping
    public Account create(@RequestBody Account account) {
        return repository.save(account);
    }

    @PatchMapping("/{id}")
    public Account patch(@PathVariable String id, @RequestBody Map<String, Object> fields) {
        Account acc = repository.findById(id).orElseThrow();
        if (fields.containsKey("name"))         acc.setName((String) fields.get("name"));
        if (fields.containsKey("maskedNumber")) acc.setMaskedNumber((String) fields.get("maskedNumber"));
        if (fields.containsKey("color"))        acc.setColor((String) fields.get("color"));
        if (fields.containsKey("totalDue"))     acc.setTotalDue(new BigDecimal(fields.get("totalDue").toString()));
        if (fields.containsKey("billingDay"))   acc.setBillingDay(Integer.parseInt(fields.get("billingDay").toString()));
        return repository.save(acc);
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(@PathVariable String id) {
        repository.deleteById(id);
        return ResponseEntity.noContent().build();
    }
}
