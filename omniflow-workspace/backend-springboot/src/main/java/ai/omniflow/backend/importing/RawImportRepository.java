package ai.omniflow.backend.importing;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface RawImportRepository extends JpaRepository<RawImport, String> {
    List<RawImport> findAllByOrderByImportedAtDesc();
}
