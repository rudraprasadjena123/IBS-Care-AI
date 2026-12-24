package com.ibscare.privatediary;
import com.ibscare.auth.UserAccount;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.math.BigDecimal;
import java.time.*;
import java.util.*;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
@RestController
@RequestMapping("/api/v1/diary")
public class PrivateDiaryController {
    public record NewEntry(
        @NotNull @Pattern(regexp = "symptom|food|lifestyle|bowel") String kind,
        @NotBlank @Size(max = 120) String title,
        @NotNull BigDecimal severity,
        @NotNull @Size(max = 1000) String notes,
        @NotNull Instant occurredAt) {}
    public record Entry(String id, String kind, String title,
        BigDecimal severity, String notes, Instant occurredAt) {}
    private final JdbcTemplate db;
    public PrivateDiaryController(JdbcTemplate db) {
        this.db = db;
    }
    @GetMapping
    public List<Entry> list(@AuthenticationPrincipal UserAccount user) {
        return db.query(
            "SELECT * FROM private_diary_entries WHERE user_id = ? ORDER BY occurred_at DESC",
            (rs, row) -> new Entry(rs.getString("id"), rs.getString("kind"),
                rs.getString("title"), rs.getBigDecimal("severity"), rs.getString("notes"),
                rs.getObject("occurred_at", LocalDateTime.class).toInstant(ZoneOffset.UTC)),
            user.getId());
    }
    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public Entry create(@AuthenticationPrincipal UserAccount user,
                        @Valid @RequestBody NewEntry e) {
        BigDecimal value = e.severity();
        int min = e.kind().equals("bowel") ? 1 : 0;
        int max = e.kind().equals("bowel") ? 7 : e.kind().equals("lifestyle") ? 24 : 10;
        if (value.compareTo(BigDecimal.valueOf(min)) < 0
                || value.compareTo(BigDecimal.valueOf(max)) > 0
                || (!e.kind().equals("lifestyle") && value.stripTrailingZeros().scale() > 0)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid value");
        }
        String id = UUID.randomUUID().toString();
        db.update("INSERT INTO private_diary_entries VALUES (?, ?, ?, ?, ?, ?, ?)",
            id, user.getId(), e.kind(), e.title(), value, e.notes(),
            LocalDateTime.ofInstant(e.occurredAt(), ZoneOffset.UTC));
        return new Entry(id, e.kind(), e.title(), value, e.notes(), e.occurredAt());
    }
    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@AuthenticationPrincipal UserAccount user, @PathVariable String id) {
        if (db.update("DELETE FROM private_diary_entries WHERE id = ? AND user_id = ?",
                id, user.getId()) == 0) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND);
        }
    }
}