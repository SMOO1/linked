package com.linked.config;

import com.github.benmanes.caffeine.cache.Cache;
import com.github.benmanes.caffeine.cache.Caffeine;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.time.Duration;
import java.util.concurrent.atomic.AtomicInteger;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

/**
 * Stops one visitor from using us to flood Wikipedia. The limits are far above normal play,
 * even for a classroom sharing one address.
 */
@Component
public class RateLimitFilter extends OncePerRequestFilter {

    private static final int REQUESTS_PER_MINUTE = 600;
    /** Finding a route takes dozens of Wikipedia calls. */
    private static final int ROUTES_PER_MINUTE = 20;

    private final Cache<String, AtomicInteger> counts = Caffeine.newBuilder()
            .expireAfterWrite(Duration.ofMinutes(1))
            .maximumSize(50_000)
            .build();

    @Override
    protected boolean shouldNotFilter(HttpServletRequest request) {
        return !request.getRequestURI().startsWith("/api/");
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        boolean route = request.getRequestURI().equals("/api/route");
        String key = (route ? "route " : "any ") + request.getRemoteAddr();
        int count = counts.get(key, k -> new AtomicInteger()).incrementAndGet();
        if (count > (route ? ROUTES_PER_MINUTE : REQUESTS_PER_MINUTE)) {
            response.setStatus(429);
            response.setContentType("application/problem+json");
            response.getWriter().write("{\"status\":429,\"detail\":\"Too many requests. Wait a minute and try again.\"}");
            return;
        }
        chain.doFilter(request, response);
    }
}
