package ai.omniflow.backend.transaction;

import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/transactions")
public class TransactionController {

    private final TransactionRepository repository;

    public TransactionController(TransactionRepository repository) {
        this.repository = repository;
    }

    @GetMapping
    public List<Transaction> list(@RequestParam(required = false) String accountId) {
        if (accountId != null) {
            return repository.findByAccountIdOrderByOccurredAtDesc(accountId);
        }
        return repository.findByDuplicateFalseOrderByOccurredAtDesc();
    }
}
