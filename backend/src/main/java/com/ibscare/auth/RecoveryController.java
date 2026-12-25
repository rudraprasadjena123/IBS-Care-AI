package com.ibscare.auth;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.nio.charset.StandardCharsets;
import java.util.Locale;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/v1/auth")
@ResponseStatus(HttpStatus.NO_CONTENT)
public class RecoveryController {
    public record Address(@NotBlank @Email @Size(max = 254) String email) {}
    public record Token(@NotBlank @Size(max = 100) String token) {}
    public record NewPassword(@NotBlank @Size(max = 100) String token,
                              @NotBlank @Size(min = 12, max = 72) String password) {}

    private final JdbcTemplate db;
    private final MailLinks links;
    private final PasswordEncoder encoder;
    private final UserAccountRepository accounts;

    public RecoveryController(JdbcTemplate db, MailLinks links, PasswordEncoder encoder,
                              UserAccountRepository accounts) {
        this.db = db;
        this.links = links;
        this.encoder = encoder;
        this.accounts = accounts;
    }

    // forgot and resend always answer 204, whether or not the account exists.
    @PostMapping("/forgot")
    public void forgot(@Valid @RequestBody Address body) {
        accounts.findByEmail(normalize(body.email()))
            .ifPresent(a -> links.send(a.getId(), a.getEmail(), "reset"));
    }

    @PostMapping("/resend")
    public void resend(@Valid @RequestBody Address body) {
        accounts.findByEmail(normalize(body.email())).filter(a -> !a.isEnabled())
            .ifPresent(a -> links.send(a.getId(), a.getEmail(), "verify"));
    }

    @PostMapping("/verify")
    public void verify(@Valid @RequestBody Token body) {
        String id = require(links.consume(body.token(), "verify"));
        db.update("UPDATE user_accounts SET email_verified = b'1' WHERE id = ?", id);
    }

    @PostMapping("/reset")
    public void reset(@Valid @RequestBody NewPassword body) {
        if (body.password().getBytes(StandardCharsets.UTF_8).length > 72) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Password is too long");
        }
        String id = require(links.consume(body.token(), "reset"));
        // Opening the emailed link also proves the address.
        db.update("UPDATE user_accounts SET password_hash = ?, email_verified = b'1' WHERE id = ?",
            encoder.encode(body.password()), id);
    }

    private static String require(String id) {
        if (id == null) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Link expired or already used");
        return id;
    }

    private static String normalize(String email) {
        return email.trim().toLowerCase(Locale.ROOT);
    }
}
