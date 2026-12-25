package com.ibscare.analytics;

import com.ibscare.auth.UserAccount;
import java.time.*;
import java.util.*;
import org.springframework.http.HttpStatus;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/v1/analytics")
public class AnalyticsController {

    public record Day(String date, double pain, double bloating, double sleep_hours) {}
    public record Result(String status, List<Day> days, List<Integer> labels) {}
    private record Cluster(String status, List<Integer> labels) {}

    private final JdbcTemplate db;
    private final RestClient ai;

    public AnalyticsController(JdbcTemplate db) {
        this.db = db;
        var factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(3000);
        factory.setReadTimeout(10000);
        this.ai = RestClient.builder().baseUrl("http://ai:8000").requestFactory(factory).build();
    }

    @GetMapping("/patterns")
    public Result patterns(@AuthenticationPrincipal UserAccount user,
                           @RequestParam(defaultValue = "UTC") String zone) {
        ZoneId zoneId;
        try {
            zoneId = ZoneId.of(zone);
        } catch (DateTimeException e) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Unknown timezone");
        }

        // date -> one list of values each for pain, bloating and sleep
        Map<LocalDate, List<List<Double>>> byDate = new TreeMap<>();
        db.query("SELECT kind, title, severity, occurred_at FROM private_diary_entries WHERE user_id = ?",
            rs -> {
                String kind = rs.getString("kind");
                String title = rs.getString("title").toLowerCase(Locale.ROOT);
                int index;
                if (kind.equals("lifestyle")) index = 2;
                else if (!kind.equals("symptom")) return;
                else if (title.contains("pain") || title.contains("discomfort")) index = 0;
                else if (title.contains("bloat")) index = 1;
                else return;
                LocalDate date = rs.getObject("occurred_at", LocalDateTime.class)
                    .toInstant(ZoneOffset.UTC).atZone(zoneId).toLocalDate();
                byDate.computeIfAbsent(date, d -> List.of(
                    new ArrayList<Double>(), new ArrayList<Double>(), new ArrayList<Double>()))
                    .get(index).add(rs.getDouble("severity"));
            }, user.getId());

        // Only days with all three measures are used. Missing values are never filled in.
        List<Day> complete = new ArrayList<>();
        byDate.forEach((date, v) -> {
            if (v.stream().noneMatch(List::isEmpty)) {
                complete.add(new Day(date.toString(), mean(v.get(0)), mean(v.get(1)), mean(v.get(2))));
            }
        });
        List<Day> days = complete.subList(Math.max(0, complete.size() - 366), complete.size());
        if (days.isEmpty()) return new Result("insufficient_data", days, List.of());

        try {
            Cluster result = ai.post().uri("/internal/v1/patterns/cluster")
                .body(Map.of("days", days.stream().map(d -> Map.of(
                    "pain", d.pain(), "bloating", d.bloating(), "sleep_hours", d.sleep_hours())).toList()))
                .retrieve().body(Cluster.class);
            return new Result(result.status(), days, result.labels());
        } catch (RestClientException e) {
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "Analysis unavailable");
        }
    }

    private static double mean(List<Double> values) {
        return values.stream().mapToDouble(Double::doubleValue).average().orElseThrow();
    }
}
