package ai.omniflow.backend.config;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;

import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import ai.omniflow.backend.account.Account;
import ai.omniflow.backend.account.AccountRepository;
import ai.omniflow.backend.account.AccountType;
import ai.omniflow.backend.transaction.Transaction;
import ai.omniflow.backend.transaction.TransactionRepository;
import ai.omniflow.backend.transaction.TransactionType;

@RestController
@RequestMapping("/api/dev")
public class SeedController {
    private final AccountRepository accounts;
    private final TransactionRepository transactions;

    public SeedController(AccountRepository accounts, TransactionRepository transactions) {
        this.accounts = accounts;
        this.transactions = transactions;
    }

    @PostMapping("/seed")
    public Map<String, Integer> seed() {
        transactions.deleteAll();
        accounts.deleteAll();
        List<Account> savedAccounts = accounts.saveAll(List.of(
                new Account("bank-main", "Axis Burgundy", AccountType.BANK, "•• 4821", new BigDecimal("1284500"), 0, 0, "#00F2FE"),
                new Account("card-hdfc", "HDFC Infinia", AccountType.CREDIT_CARD, "•• 9014", new BigDecimal("-36400"), 18, 18420, "#7C5CFC"),
                new Account("card-amex", "Amex Platinum", AccountType.CREDIT_CARD, "•• 7702", new BigDecimal("-21820"), 24, 9240, "#FF4D8D"),
                new Account("card-icici", "ICICI Sapphiro", AccountType.CREDIT_CARD, "•• 3308", new BigDecimal("-13120"), 12, 6180, "#4FACFE")));
        LocalDateTime now = LocalDateTime.now().withMinute(0).withSecond(0).withNano(0);
        List<Transaction> savedTransactions = transactions.saveAll(List.of(
                tx("bank-main", now.minusDays(8), "10000", TransactionType.DEBIT, "UPI/HDFC/CC-BILL"),
                tx("card-hdfc", now.minusDays(7), "10000", TransactionType.CREDIT, "CREDIT CARD PAYMENT THANK YOU"),
                tx("bank-main", now.minusDays(3), "180000", TransactionType.CREDIT, "ACME PAYROLL AUGUST"),
                tx("card-amex", now.minusDays(2), "6800", TransactionType.DEBIT, "AIR INDIA"),
                tx("card-icici", now.minusDays(1), "2499", TransactionType.DEBIT, "SPOTIFY + STREAMING")));
        return Map.of("accounts", savedAccounts.size(), "transactions", savedTransactions.size());
    }

    private Transaction tx(String accountId, LocalDateTime date, String amount, TransactionType type, String description) {
        return new Transaction(null, accountId, date, new BigDecimal(amount), type, description,
                "Uncategorized", "Pending", false, "UNKNOWN", "seed", null, false, Map.of());
    }
}
