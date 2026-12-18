import { useEffect, useState } from "react";
import { useNavigation } from "react-router";

/** How long a page may take before the bar appears, so quick pages don't flash it. */
const showAfterMs = 120;

/** A thin bar across the top of the screen while any page is loading or saving. */
export function NavigationProgress() {
  const working = useNavigation().state !== "idle";
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (!working) {
      setVisible(false);
      return;
    }
    const timer = setTimeout(() => setVisible(true), showAfterMs);
    return () => clearTimeout(timer);
  }, [working]);

  if (!visible) return null;
  return (
    <div
      role="progressbar"
      aria-label="Loading page"
      className="fixed inset-x-0 top-0 z-50 h-1 overflow-hidden bg-primary/15"
    >
      <div className="navigation-progress-bar h-full w-1/3 bg-primary" />
    </div>
  );
}
