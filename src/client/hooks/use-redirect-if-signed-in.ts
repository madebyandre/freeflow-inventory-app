import { useEffect } from "react";
import { useNavigate } from "react-router";
import { api, type Me } from "@/api";

/**
 * Sends someone who is already signed in from the log-in or sign-up page to the
 * app. It checks in the background, so the form shows at once instead of
 * waiting for the answer. A demo visitor stays, to sign up or log in for real.
 */
export function useRedirectIfSignedIn() {
  const navigate = useNavigate();
  useEffect(() => {
    let leftPage = false;
    api<Me>("/me")
      .then((me) => {
        if (!leftPage && !me.business.isDemo) void navigate("/", { replace: true });
      })
      .catch(() => {});
    return () => {
      leftPage = true;
    };
  }, [navigate]);
}
