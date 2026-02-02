import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  formatRelativeTime,
  formatTime,
  formatDateTime,
  formatDate,
  formatClockTime,
  formatClockDate,
} from './utils';

describe('utils', () => {
  describe('formatRelativeTime', () => {
    beforeEach(() => {
      vi.useFakeTimers();
      vi.setSystemTime(new Date('2024-01-15T12:00:00.000Z'));
    });

    afterEach(() => {
      vi.useRealTimers();
    });

    it('should return "just now" for timestamps less than a minute ago', () => {
      const timestamp = Date.now() - 30000; // 30 seconds ago
      expect(formatRelativeTime(timestamp)).toBe('just now');
    });

    it('should return minutes for timestamps less than an hour ago', () => {
      const timestamp = Date.now() - 5 * 60 * 1000; // 5 minutes ago
      expect(formatRelativeTime(timestamp)).toBe('5m ago');
    });

    it('should return hours for timestamps less than a day ago', () => {
      const timestamp = Date.now() - 3 * 60 * 60 * 1000; // 3 hours ago
      expect(formatRelativeTime(timestamp)).toBe('3h ago');
    });

    it('should return days for timestamps less than a week ago', () => {
      const timestamp = Date.now() - 2 * 24 * 60 * 60 * 1000; // 2 days ago
      expect(formatRelativeTime(timestamp)).toBe('2d ago');
    });

    it('should return formatted date for timestamps over a week ago', () => {
      const timestamp = Date.now() - 10 * 24 * 60 * 60 * 1000; // 10 days ago
      const result = formatRelativeTime(timestamp);
      expect(result).toMatch(/Jan \d+/);
    });
  });

  describe('formatTime', () => {
    it('should format time in 12-hour format', () => {
      const timestamp = new Date('2024-01-15T14:30:00.000Z').getTime();
      const result = formatTime(timestamp);
      // Result depends on locale, but should contain time
      expect(result).toMatch(/\d{1,2}:\d{2}/);
    });

    it('should include AM/PM indicator', () => {
      const morningTimestamp = new Date('2024-01-15T09:00:00.000Z').getTime();
      const eveningTimestamp = new Date('2024-01-15T21:00:00.000Z').getTime();
      
      const morning = formatTime(morningTimestamp);
      const evening = formatTime(eveningTimestamp);
      
      expect(morning.toLowerCase()).toMatch(/am|pm/);
      expect(evening.toLowerCase()).toMatch(/am|pm/);
    });
  });

  describe('formatDateTime', () => {
    it('should include both date and time', () => {
      const timestamp = new Date('2024-01-15T14:30:00.000Z').getTime();
      const result = formatDateTime(timestamp);
      
      expect(result).toMatch(/Jan/);
      expect(result).toMatch(/\d{1,2}:\d{2}/);
    });
  });

  describe('formatDate', () => {
    it('should format date with month, day, and year', () => {
      const timestamp = new Date('2024-01-15T14:30:00.000Z').getTime();
      const result = formatDate(timestamp);
      
      expect(result).toMatch(/Jan/);
      expect(result).toMatch(/15/);
      expect(result).toMatch(/2024/);
    });
  });

  describe('formatClockTime', () => {
    it('should format time in 24-hour format with seconds', () => {
      const date = new Date('2024-01-15T14:30:45.000Z');
      const result = formatClockTime(date);
      
      expect(result).toMatch(/\d{2}:\d{2}:\d{2}/);
    });
  });

  describe('formatClockDate', () => {
    it('should return day of week and date', () => {
      const date = new Date('2024-01-15T14:30:00.000Z'); // Monday
      const result = formatClockDate(date);
      
      expect(result).toMatch(/MON|TUE|WED|THU|FRI|SAT|SUN/);
      expect(result).toMatch(/JAN|FEB|MAR|APR|MAY|JUN|JUL|AUG|SEP|OCT|NOV|DEC/);
    });

    it('should include the day number', () => {
      const date = new Date('2024-01-15T14:30:00.000Z');
      const result = formatClockDate(date);
      
      expect(result).toContain('15');
    });
  });
});
