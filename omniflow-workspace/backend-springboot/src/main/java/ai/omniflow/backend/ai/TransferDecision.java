package ai.omniflow.backend.ai;

public record TransferDecision(boolean match, double confidence, String explanation) {
}
