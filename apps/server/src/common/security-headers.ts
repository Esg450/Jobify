import type { NextFunction, Request, Response } from 'express';

const CONTENT_SECURITY_POLICY = [
  "default-src 'self'",
  "script-src 'self'",
  // React and dnd-kit set style attributes.
  "style-src 'self' 'unsafe-inline'",
  // Company logos and images in postings come from anywhere; chart exports use blob URLs.
  "img-src 'self' data: blob: https: http:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'self'",
].join('; ');

/**
 * Browser hardening for every response. HSTS and upgrade-insecure-requests are left out on
 * purpose: Jobify is often used over plain HTTP on a home network, and HTTPS belongs to the
 * reverse proxy in front of it.
 */
export function securityHeaders(_request: Request, response: Response, next: NextFunction): void {
  response.setHeader('Content-Security-Policy', CONTENT_SECURITY_POLICY);
  response.setHeader('X-Content-Type-Options', 'nosniff');
  response.setHeader('X-Frame-Options', 'SAMEORIGIN');
  response.setHeader('Referrer-Policy', 'same-origin');
  next();
}
