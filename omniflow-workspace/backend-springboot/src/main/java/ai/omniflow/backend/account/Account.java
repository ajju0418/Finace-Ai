package ai.omniflow.backend.account;

import jakarta.persistence.*;
import java.math.BigDecimal;

@Entity
@Table(name = "accounts")
public class Account {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private String id;

    private String name;

    @Enumerated(EnumType.STRING)
    private AccountType type;

    private String maskedNumber;

    @Column(precision = 15, scale = 2)
    private BigDecimal balance = BigDecimal.ZERO;

    @Column(precision = 15, scale = 2)
    private BigDecimal totalDue = BigDecimal.ZERO;

    private int billingDay;
    private int rewardPoints;
    private String color;

    public Account() {}

    public Account(String name, AccountType type, String maskedNumber, String color) {
        this.name = name;
        this.type = type;
        this.maskedNumber = maskedNumber;
        this.color = color;
    }

    public String getId() { return id; }
    public String getName() { return name; }
    public AccountType getType() { return type; }
    public String getMaskedNumber() { return maskedNumber; }
    public BigDecimal getBalance() { return balance; }
    public BigDecimal getTotalDue() { return totalDue; }
    public int getBillingDay() { return billingDay; }
    public int getRewardPoints() { return rewardPoints; }
    public String getColor() { return color; }

    public void setId(String id) { this.id = id; }
    public void setName(String name) { this.name = name; }
    public void setType(AccountType type) { this.type = type; }
    public void setMaskedNumber(String maskedNumber) { this.maskedNumber = maskedNumber; }
    public void setBalance(BigDecimal balance) { this.balance = balance; }
    public void setTotalDue(BigDecimal totalDue) { this.totalDue = totalDue; }
    public void setBillingDay(int billingDay) { this.billingDay = billingDay; }
    public void setRewardPoints(int rewardPoints) { this.rewardPoints = rewardPoints; }
    public void setColor(String color) { this.color = color; }
}
