package ai.omniflow.backend.importing;

import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(name = "raw_imports")
public class RawImport {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private String id;

    private String fileName;
    private String accountId;
    private Instant importedAt;
    private int rowCount;
    private String status;

    public RawImport() {}

    public String getId() { return id; }
    public String getFileName() { return fileName; }
    public String getAccountId() { return accountId; }
    public Instant getImportedAt() { return importedAt; }
    public int getRowCount() { return rowCount; }
    public String getStatus() { return status; }

    public void setId(String id) { this.id = id; }
    public void setFileName(String fileName) { this.fileName = fileName; }
    public void setAccountId(String accountId) { this.accountId = accountId; }
    public void setImportedAt(Instant importedAt) { this.importedAt = importedAt; }
    public void setRowCount(int rowCount) { this.rowCount = rowCount; }
    public void setStatus(String status) { this.status = status; }
}
