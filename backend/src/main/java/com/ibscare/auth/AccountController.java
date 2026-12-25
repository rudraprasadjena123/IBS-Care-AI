package com.ibscare.auth;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.authentication.logout.SecurityContextLogoutHandler;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
public class AccountController {

    public record Confirm(@NotBlank @Size(max = 72) String password) {}

    private final JdbcTemplate db;
    private final PasswordEncoder encoder;
    private final TransactionTemplate transaction;

    public AccountController(JdbcTemplate db, PasswordEncoder encoder, TransactionTemplate transaction) {
        this.db = db;
        this.encoder = encoder;
        this.transaction = transaction;
    }

    @PostMapping("/api/v1/auth/delete-account")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@AuthenticationPrincipal UserAccount user, @Valid @RequestBody Confirm body,
                       Authentication authentication, HttpServletRequest request, HttpServletResponse response) {
        if (!encoder.matches(body.password(), user.getPassword())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Wrong password");
        }
        // Both deletes succeed together or neither does. Entries go first because of the foreign key.
        transaction.executeWithoutResult(status -> {
            db.update("DELETE FROM private_diary_entries WHERE user_id = ?", user.getId());
            db.update("DELETE FROM user_accounts WHERE id = ?", user.getId());
        });
        new SecurityContextLogoutHandler().logout(request, response, authentication);
    }
}
