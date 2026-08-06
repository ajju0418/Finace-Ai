package ai.omniflow.backend.importing;

import static org.assertj.core.api.Assertions.assertThat;

import java.io.StringReader;

import org.junit.jupiter.api.Test;

class CsvParsingServiceTest {
    private final CsvParsingService service = new CsvParsingService();

    @Test
    void skipsMetadataAndDetectsTransactionHeaders() {
        String csv = "Statement for account,XXXX4821\nGenerated,2026-08-01\n\n"
                + "Transaction Date,Narration,Debit,Credit\n"
                + "01/08/2026,UPI/HDFC/CC-BILL,10000,\n"
                + "02/08/2026,ACME PAYROLL,,180000\n";

        CsvPreview preview = service.preview(new StringReader(csv));

        assertThat(preview.headerRow()).isEqualTo(3);
        assertThat(preview.headers()).containsExactly("Transaction Date", "Narration", "Debit", "Credit");
        assertThat(preview.sampleRows()).hasSize(2);
        assertThat(preview.sampleRows().getFirst().get("Narration")).isEqualTo("UPI/HDFC/CC-BILL");
    }

    @Test
    void rejectsFilesWithoutRecognizableHeaders() {
        org.assertj.core.api.Assertions.assertThatThrownBy(
                () -> service.preview(new StringReader("hello,world\nfoo,bar")))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("header");
    }
}
