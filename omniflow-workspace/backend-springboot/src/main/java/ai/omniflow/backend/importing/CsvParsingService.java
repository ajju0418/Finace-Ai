package ai.omniflow.backend.importing;

import java.io.BufferedReader;
import java.io.IOException;
import java.io.InputStreamReader;
import java.io.Reader;
import java.io.StringReader;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;

import org.springframework.stereotype.Service;

import com.opencsv.CSVParserBuilder;
import com.opencsv.CSVReader;
import com.opencsv.CSVReaderBuilder;
import com.opencsv.exceptions.CsvException;

@Service
public class CsvParsingService {

    private static final Set<String> HEADER_SIGNALS = Set.of(
            "date", "transaction date", "value date", "posting date", "txn date", "tran date",
            "description", "narration", "details", "particulars", "remarks", "transaction remarks",
            "amount", "txn amount", "transaction amount", "net amount", "amt",
            "debit", "withdrawal", "withdrawal amt", "dr",
            "credit", "deposit", "deposit amt", "cr",
            "dr/cr", "debit /credit", "type", "transaction type", "mode", "chq no", "ref no");

    public CsvPreview preview(Reader source) {
        String raw = readRaw(source);
        char delimiter = detectDelimiter(raw);
        List<String[]> rows = parseWithDelimiter(raw, delimiter);
        if (rows.isEmpty()) throw new IllegalArgumentException("The CSV file is empty");
        int headerRow = detectHeaderRow(rows);
        List<String> headers = uniqueHeaders(rows.get(headerRow));
        List<Map<String, String>> data = mapRows(rows, headerRow, headers);
        Map<String, String> meta = extractMeta(rows, headerRow, delimiter);
        return new CsvPreview(headerRow, headers, data.stream().limit(8).toList(), meta);
    }

    public List<Map<String, String>> parseAll(Reader source) {
        String raw = readRaw(source);
        char delimiter = detectDelimiter(raw);
        List<String[]> rows = parseWithDelimiter(raw, delimiter);
        int headerRow = detectHeaderRow(rows);
        List<String> headers = uniqueHeaders(rows.get(headerRow));
        return mapRows(rows, headerRow, headers);
    }

    public Reader utf8(byte[] bytes) {
        return new InputStreamReader(new java.io.ByteArrayInputStream(bytes), StandardCharsets.UTF_8);
    }

    public String readRawContent(Reader source) {
        return readRaw(source);
    }

    public char detectDelimiterPublic(String raw) {
        return detectDelimiter(raw);
    }

    public Map<String, String> extractMetaFromRaw(String raw, char delimiter) {
        List<String[]> rows = parseWithDelimiter(raw, delimiter);
        int headerRow = detectHeaderRow(rows);
        return extractMeta(rows, headerRow, delimiter);
    }

    /**
     * Detects the delimiter by checking which candidate produces the most consistent column counts.
     * Handles ~|~ by normalising it to | before detection.
     */
    char detectDelimiter(String raw) {
        // Normalise HDFC-style ~|~ to plain |
        String normalised = raw.replace("~|~", "|");
        if (!normalised.equals(raw)) return '|';

        char[] candidates = {',', ';', '\t', '|'};
        char best = ',';
        int bestScore = -1;
        for (char c : candidates) {
            long lines = normalised.lines().filter(l -> !l.isBlank()).limit(10).count();
            long consistent = normalised.lines().filter(l -> !l.isBlank()).limit(10)
                    .filter(l -> countOccurrences(l, c) > 0).count();
            if (consistent > bestScore) {
                bestScore = (int) consistent;
                best = c;
            }
        }
        return best;
    }

    private List<String[]> parseWithDelimiter(String raw, char delimiter) {
        // Normalise ~|~ to | so opencsv can split on |
        String normalised = raw.replace("~|~", "|");
        try (CSVReader reader = new CSVReaderBuilder(new StringReader(normalised))
                .withCSVParser(new CSVParserBuilder().withSeparator(delimiter).build())
                .build()) {
            return reader.readAll();
        } catch (IOException | CsvException e) {
            throw new IllegalArgumentException("Unable to parse CSV", e);
        }
    }

    private String readRaw(Reader source) {
        try (BufferedReader br = new BufferedReader(source)) {
            StringBuilder sb = new StringBuilder();
            String line;
            while ((line = br.readLine()) != null) {
                sb.append(line).append("\n");
            }
            return sb.toString().replace("\uFEFF", ""); // strip BOM
        } catch (IOException e) {
            throw new IllegalArgumentException("Unable to read CSV", e);
        }
    }

    int detectHeaderRow(List<String[]> rows) {
        int bestRow = 0;
        int bestScore = -1;
        for (int index = 0; index < Math.min(rows.size(), 30); index++) {
            int score = Arrays.stream(rows.get(index))
                    .map(this::normalize)
                    .mapToInt(v -> HEADER_SIGNALS.contains(v) ? 2 : signalContains(v) ? 1 : 0)
                    .sum();
            if (score > bestScore) {
                bestScore = score;
                bestRow = index;
            }
        }
        if (bestScore < 1) {
            throw new IllegalArgumentException(
                    "Could not detect a transaction header row. Make sure the CSV has column headers like Date, Description, Amount, Debit, Credit.");
        }
        return bestRow;
    }

    private boolean signalContains(String value) {
        return HEADER_SIGNALS.stream().anyMatch(value::contains);
    }

    private List<String> uniqueHeaders(String[] row) {
        List<String> headers = new ArrayList<>();
        Map<String, Integer> seen = new LinkedHashMap<>();
        for (int i = 0; i < row.length; i++) {
            String base = row[i].isBlank() ? "Column " + (i + 1) : row[i].trim();
            int count = seen.merge(base, 1, Integer::sum);
            headers.add(count == 1 ? base : base + " (" + count + ")");
        }
        return headers;
    }

    private List<Map<String, String>> mapRows(List<String[]> rows, int headerRow, List<String> headers) {
        List<Map<String, String>> mapped = new ArrayList<>();
        for (int ri = headerRow + 1; ri < rows.size(); ri++) {
            String[] row = rows.get(ri);
            if (Arrays.stream(row).allMatch(v -> v == null || v.isBlank())) continue;
            Map<String, String> values = new LinkedHashMap<>();
            for (int c = 0; c < headers.size(); c++) {
                values.put(headers.get(c), c < row.length ? row[c].trim() : "");
            }
            mapped.add(values);
        }
        return mapped;
    }

    private String normalize(String value) {
        return value.replace("\uFEFF", "").trim().toLowerCase(Locale.ROOT).replaceAll("[^a-z/\\s]", "").trim();
    }

    private int countOccurrences(String line, char c) {
        int count = 0;
        for (char ch : line.toCharArray()) if (ch == c) count++;
        return count;
    }

    /**
     * Scans rows before the header row for key-value metadata.
     * Handles both pipe-delimited (HDFC ~|~) and comma-delimited formats.
     */
    Map<String, String> extractMeta(List<String[]> rows, int headerRow, char delimiter) {
        Map<String, String> meta = new LinkedHashMap<>();
        for (int i = 0; i < headerRow; i++) {
            String[] row = rows.get(i);
            if (row.length >= 2) {
                String key = row[0].trim().toLowerCase(Locale.ROOT)
                        .replaceAll("[^a-z0-9 ]", "").trim();
                String val = row[1].trim();
                if (!key.isBlank() && !val.isBlank()) meta.put(key, val);
            }
        }
        return meta;
    }
}
