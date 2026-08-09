package ai.omniflow.backend.transaction;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.math.BigDecimal;
import java.util.List;

public interface TransactionRepository extends JpaRepository<Transaction, String> {

    List<Transaction> findByAccountIdOrderByOccurredAtDesc(String accountId);

    List<Transaction> findByDuplicateFalseOrderByOccurredAtDesc();

    @Query("SELECT COALESCE(SUM(t.amount), 0) FROM Transaction t WHERE t.accountId = :accountId AND t.type = 'DEBIT' AND t.duplicate = false")
    BigDecimal sumSpendByAccount(@Param("accountId") String accountId);

    @Query("SELECT COALESCE(SUM(t.cashback), 0) FROM Transaction t WHERE t.accountId = :accountId AND t.duplicate = false")
    BigDecimal sumCashbackByAccount(@Param("accountId") String accountId);

    @Query("SELECT COALESCE(SUM(t.cashback), 0) FROM Transaction t WHERE t.duplicate = false")
    BigDecimal sumTotalCashback();

    @Query("SELECT t.category, COALESCE(SUM(t.amount), 0) FROM Transaction t WHERE t.type = 'DEBIT' AND t.duplicate = false GROUP BY t.category")
    List<Object[]> spendByCategory();

    @Query("SELECT COALESCE(SUM(t.amount), 0) FROM Transaction t WHERE t.type = 'DEBIT' AND t.duplicate = false")
    BigDecimal totalSpend();

    @Query("SELECT COALESCE(SUM(t.amount), 0) FROM Transaction t WHERE t.type = 'CREDIT' AND t.duplicate = false")
    BigDecimal totalIncome();
}
