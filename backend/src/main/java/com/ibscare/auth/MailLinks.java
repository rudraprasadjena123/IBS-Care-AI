package com.ibscare.auth;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.Duration;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.util.Base64;
import java.util.HexFormat;
import java.util.List;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mail.MailException;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.stereotype.Service;

/** Emails single-use links. Only a hash of each token is stored. */
@Service
public class MailLinks {
    private final JdbcTemplate db;
    private final JavaMailSender mail;
    private final String baseUrl;
    private final SecureRandom random = new SecureRandom();

    public MailLinks(JdbcTemplate db, JavaMailSender mail,
                     @Value("${app.base-url:http://localhost:8088}") String baseUrl) {
        this.db = db;
        this.mail = mail;
        this.baseUrl = baseUrl;
    }

    public void send(String userId, String email, String purpose) {
        byte[] bytes = new byte[32];
        random.nextBytes(bytes);
        String token = Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
        Duration life = purpose.equals("reset") ? Duration.ofMinutes(30) : Duration.ofHours(24);
        db.update("DELETE FROM account_tokens WHERE user_id = ? AND purpose = ?", userId, purpose);
        db.update("INSERT INTO account_tokens VALUES (?, ?, ?, ?)",
            hash(token), userId, purpose, LocalDateTime.now(ZoneOffset.UTC).plus(life));

        var message = new SimpleMailMessage();
        message.setFrom("no-reply@ibscare.local");
        message.setTo(email);
        message.setSubject(purpose.equals("reset") ? "Reset your password" : "Confirm your email");
        // The token is after '#', so it is not sent to the web server or written to its logs.
        message.setText("Open this link:\n\n" + baseUrl + "/#" + purpose + "=" + token
            + "\n\nIf you did not ask for this, ignore this email.");
        try {
            mail.send(message);
        } catch (MailException e) {
            LoggerFactory.getLogger(MailLinks.class).warn("Could not send a {} email", purpose);
        }
    }

    /** Returns the user id if the token is valid, and uses it up. Otherwise returns null. */
    public String consume(String token, String purpose) {
        List<String> ids = db.queryForList(
            "SELECT user_id FROM account_tokens WHERE token_hash = ? AND purpose = ? AND expires_at > ?",
            String.class, hash(token), purpose, LocalDateTime.now(ZoneOffset.UTC));
        if (ids.isEmpty() || db.update("DELETE FROM account_tokens WHERE token_hash = ?", hash(token)) != 1) {
            return null;
        }
        return ids.get(0);
    }

    private static String hash(String token) {
        try {
            return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256")
                .digest(token.getBytes(StandardCharsets.UTF_8)));
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }
}
