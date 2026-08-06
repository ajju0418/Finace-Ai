package ai.omniflow.backend.importing;

import java.io.IOException;
import java.io.InputStreamReader;
import java.io.Reader;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;

import org.springframework.stereotype.Service;

import com.opencsv.CSVReader;
import com.opencsv.exceptions.CsvException;

@Service
public class CsvParsingService {
    private static final Set<String> HEADER_SIGNALS = Set.of(
            "date", "transaction date", "value date", "description", "narration", "details",
            "amount", "debit", "credit", "withdrawal", "deposit", "dr/cr", "type");

    public CsvPreview preview(Reader source) {
        List<String[]> rows = readAll(source);
        if (rows.isEmpty()) {
            throw new IllegalArgumentException("The CSV file is empty");
        }
        int headerRow = detectHeaderRow(rows);
        List<String> headers = uniqueHeaders(rows.get(headerRow));
        List<Map<String, String>> data = mapRows(rows, headerRow, headers);
        return new CsvPreview(headerRow, headers, data.stream().limit(8).toList());
    }

    public List<Map<String, String>> parseAll(Reader source) {
        List<String[]> rows = readAll(source);
        int headerRow = detectHeaderRow(rows);
        List<String> headers = uniqueHeaders(rows.get(headerRow));
        return mapRows(rows, headerRow, headers);
    }

    public Reader utf8(byte[] bytes) {
        return new InputStreamReader(new java.io.ByteArrayInputStream(bytes), StandardCharsets.UTF_8);
    }

    private List<String[]> readAll(Reader source) {
        try (CSVReader reader = new CSVReader(source)) {
            return reader.readAll();
        } catch (IOException | CsvException exception) {
            throw new IllegalArgumentException("Unable to parse CSV", exception);
        }
    }

    int detectHeaderRow(List<String[]> rows) {
        int bestRow = 0;
        int bestScore = -1;
        for (int index = 0; index < Math.min(rows.size(), 30); index++) {
            int score = Arrays.stream(rows.get(index))
                    .map(value -> normalize(value))
                    .mapToInt(value -> HEADER_SIGNALS.contains(value) ? 2 : signalContains(value) ? 1 : 0)
                    .sum();
            if (score > bestScore) {
                bestScore = score;
                bestRow = index;
            }
        }
        if (bestScore < 3) {
            throw new IllegalArgumentException("Could not detect a transaction header row");
        }
        return bestRow;
    }

    private boolean signalContains(String value) {
        return HEADER_SIGNALS.stream().anyMatch(signal -> value.contains(signal));
    }

    private List<String> uniqueHeaders(String[] row) {
        List<String> headers = new ArrayList<>();
        Map<String, Integer> duplicates = new LinkedHashMap<>();
        for (int index = 0; index < row.length; index++) {
            String base = row[index].isBlank() ? "Column " + (index + 1) : row[index].trim();
            Integer previous = duplicates.get(base);
            int count = previous == null ? 1 : previous + 1;
            duplicates.put(base, count);
            headers.add(count == 1 ? base : base + " (" + count + ")");
        }
        return headers;
    }

    private List<Map<String, String>> mapRows(List<String[]> rows, int headerRow, List<String> headers) {
        List<Map<String, String>> mapped = new ArrayList<>();
        for (int rowIndex = headerRow + 1; rowIndex < rows.size(); rowIndex++) {
            String[] row = rows.get(rowIndex);
            if (Arrays.stream(row).allMatch(value -> value == null || value.isBlank())) {
                continue;
            }
            Map<String, String> values = new LinkedHashMap<>();
            for (int column = 0; column < headers.size(); column++) {
                values.put(headers.get(column), column < row.length ? row[column].trim() : "");
            }
            mapped.add(values);
        }
        return mapped;
    }

    private String normalize(String value) {
        return value.replace("\uFEFF", "").trim().toLowerCase(Locale.ROOT).replaceAll("[^a-z/ ]", "");
    }
}
