package com.ibscare.auth;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

/** Ends sessions whose password has since changed, or whose account was deleted. */
@Component
public class SessionGuard extends OncePerRequestFilter {
    private final JdbcTemplate db;

    public SessionGuard(JdbcTemplate db) {
        this.db = db;
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response,
                                    FilterChain chain) throws ServletException, IOException {
        var auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth != null && auth.getPrincipal() instanceof UserAccount user) {
            var hashes = db.queryForList("SELECT password_hash FROM user_accounts WHERE id = ?",
                String.class, user.getId());
            if (hashes.isEmpty() || !hashes.get(0).equals(user.getPassword())) {
                var session = request.getSession(false);
                if (session != null) session.invalidate();
                SecurityContextHolder.clearContext();
                String path = request.getRequestURI();
                if (!path.startsWith("/api/v1/auth/") || path.endsWith("/me") || path.endsWith("/delete-account")) {
                    response.setStatus(401);
                    return;
                }
            }
        }
        chain.doFilter(request, response);
    }
}
