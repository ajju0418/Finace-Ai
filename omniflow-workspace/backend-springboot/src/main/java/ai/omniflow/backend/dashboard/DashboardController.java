package ai.omniflow.backend.dashboard;

import java.util.List;
import java.util.Map;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/dashboard")
public class DashboardController {
    @GetMapping("/summary")
    public Map<String, Object> summary() {
        return Map.of(
                "netWorth", 2487500,
                "monthlySpend", 86420,
                "cashbackEarned", 4830,
                "savingsRate", 34.8);
    }

    @GetMapping("/cash-flow")
    public Map<String, Object> cashFlow() {
        return Map.of(
                "nodes", List.of(
                        node("Salary", "#00F2FE"), node("Freelance", "#6EE7F9"),
                        node("Main Bank", "#4FACFE"), node("HDFC Infinia", "#7C5CFC"),
                        node("Investments", "#18E0A8"), node("Home", "#FFB86B"),
                        node("Lifestyle", "#FF4D8D"), node("Travel", "#FF0844")),
                "links", List.of(
                        link("Salary", "Main Bank", 180000), link("Freelance", "Main Bank", 42000),
                        link("Main Bank", "Investments", 72000), link("Main Bank", "Home", 48000),
                        link("Main Bank", "HDFC Infinia", 36000), link("HDFC Infinia", "Lifestyle", 22000),
                        link("HDFC Infinia", "Travel", 14000)));
    }

    private Map<String, Object> node(String name, String color) {
        return Map.of("name", name, "color", color);
    }

    private Map<String, Object> link(String source, String target, int value) {
        return Map.of("source", source, "target", target, "value", value);
    }
}
