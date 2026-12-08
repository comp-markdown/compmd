//! When the preview looks at the files its page was served for a change (docs/component-files.md, decision 14): at a
//! steady interval while it runs. A test gives a schedule of its own, which says when each look is.

use std::thread;
use std::time::{Duration, Instant};

/// When the files are looked at: each look's time, given once it is due.
pub(crate) trait LookSchedule: Send {
    /// Waits until the next look is due and gives its time; `None` when there are no more.
    fn next_look(&mut self) -> Option<Instant>;
}

/// A look at a steady interval, the first one interval after the preview starts.
pub(crate) struct LookInterval(Duration);

impl Default for LookInterval {
    /// Every quarter second: a change is told soon after it settles, and the files are read rarely enough to cost
    /// nothing.
    fn default() -> Self {
        Self(Duration::from_millis(250))
    }
}

impl LookSchedule for LookInterval {
    fn next_look(&mut self) -> Option<Instant> {
        thread::sleep(self.0);
        Some(Instant::now())
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_look_is_due_once_its_interval_has_passed() {
        let before = Instant::now();
        let at = LookInterval(Duration::from_millis(1))
            .next_look()
            .expect("a look");
        assert!(at >= before + Duration::from_millis(1));
        assert_eq!(LookInterval::default().0, Duration::from_millis(250));
    }
}
