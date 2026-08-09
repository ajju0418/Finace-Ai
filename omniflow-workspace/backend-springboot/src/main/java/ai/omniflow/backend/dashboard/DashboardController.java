package ai.omniflow.backend.dashboard;

import ai.omniflow.backend.account.Account;
import ai.omniflow.backend.account.AccountRepository;
import ai.omniflow.backend.transaction.TransactionRepository;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.math.BigDecimal;
import java.util.*;

@RestController
@RequestMapping("/api/dashboard")
public class DashboardController {

    private final TransactionRepository transactions;
    private final AccountRepository accounts;

    public DashboardController(TransactionRepository transactions, AccountRepository accounts) {
        this.transactions = transactions;
        this.accounts = accounts;
    }

    @GetMapping("/summary")
    public Map<String, Object> summary() {
        BigDecimal totalSpend = transactions.totalSpend();
        BigDecimal totalIncome = transactions.totalIncome();
        BigDecimal totalCashback = transactions.sumTotalCashback();

        List<Account> allAccounts = accounts.findAll();
        BigDecimal netWorth = allAccounts.stream()
                .map(Account::getBalance)
                .filter(Objects::nonNull)
                .reduce(BigDecimal.ZERO, BigDecimal::add);

        Map<String, Object> result = new LinkedHashMap<>();
        result.put("netWorth", netWorth);
        result.put("totalSpend", totalSpend);
        result.put("totalIncome", totalIncome);
        result.put("totalCashback", totalCashback);
        result.put("savingsRate", totalIncome.signum() == 0 ? 0 :
                totalIncome.subtract(totalSpend).multiply(BigDecimal.valueOf(100))
                        .divide(totalIncome, 1, java.math.RoundingMode.HALF_UP));
        return result;
    }

    @GetMapping("/spend-by-category")
    public List<Map<String, Object>> spendByCategory() {
        return transactions.spendByCategory().stream().map(row -> {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("category", row[0]);
            m.put("amount", row[1]);
            return m;
        }).toList();
    }

    @GetMapping("/cashback-by-account")
    public List<Map<String, Object>> cashbackByAccount() {
        return accounts.findAll().stream().map(acc -> {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("accountId", acc.getId());
            m.put("accountName", acc.getName());
            m.put("type", acc.getType());
            m.put("cashback", transactions.sumCashbackByAccount(acc.getId()));
            m.put("totalSpend", transactions.sumSpendByAccount(acc.getId()));
            m.put("color", acc.getColor());
            return m;
        }).toList();
    }
}
