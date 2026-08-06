package ai.omniflow.backend.ai;

public record ExpenseCategory(
        String mainCategory,
        String subCategory,
        boolean isSubscription,
        String habitFlag) {
}
