package com.ibscare.auth;
import java.time.Instant;
public record AuthResponse(
    String id,
    String email,
    String displayName,
    Instant createdAt
) {
    public static AuthResponse from(UserAccount account) {
        return new AuthResponse(
            account.getId(),
            account.getEmail(),
            account.getDisplayName(),
            account.getCreatedAt()
        );
    }
}
