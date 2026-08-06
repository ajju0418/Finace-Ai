package ai.omniflow.backend.account;

import java.math.BigDecimal;

import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;

@Document("accounts")
public record Account(
        @Id String id,
        String name,
        AccountType type,
        String maskedNumber,
        BigDecimal balance,
        int billingDay,
        int rewardPoints,
        String color) {
}
