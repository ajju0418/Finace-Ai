package ai.omniflow.backend.transaction;

import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.LocalDate;

@Entity
@Table(name = "transactions")
public class Transaction {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private String id;

    @Column(nullable = false)
    private String accountId;

    @Column(nullable = false)
    private LocalDate occurredAt;

    @Column(precision = 15, scale = 2, nullable = false)
    private BigDecimal amount;

    @Enumerated(EnumType.STRING)
    private TransactionType type;

    @Column(length = 500)
    private String description;

    private String category;

    @Column(precision = 10, scale = 2)
    private BigDecimal cashback = BigDecimal.ZERO;

    private boolean duplicate;

    private String sourceImportId;

    public Transaction() {}

    public String getId() { return id; }
    public String getAccountId() { return accountId; }
    public LocalDate getOccurredAt() { return occurredAt; }
    public BigDecimal getAmount() { return amount; }
    public TransactionType getType() { return type; }
    public String getDescription() { return description; }
    public String getCategory() { return category; }
    public BigDecimal getCashback() { return cashback; }
    public boolean isDuplicate() { return duplicate; }
    public String getSourceImportId() { return sourceImportId; }

    public void setId(String id) { this.id = id; }
    public void setAccountId(String accountId) { this.accountId = accountId; }
    public void setOccurredAt(LocalDate occurredAt) { this.occurredAt = occurredAt; }
    public void setAmount(BigDecimal amount) { this.amount = amount; }
    public void setType(TransactionType type) { this.type = type; }
    public void setDescription(String description) { this.description = description; }
    public void setCategory(String category) { this.category = category; }
    public void setCashback(BigDecimal cashback) { this.cashback = cashback; }
    public void setDuplicate(boolean duplicate) { this.duplicate = duplicate; }
    public void setSourceImportId(String sourceImportId) { this.sourceImportId = sourceImportId; }
}
