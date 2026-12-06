
import { useState } from "react";
import {
  BookOpen,
  CalendarDays,
  ChartNoAxesCombined,
  CircleAlert,
} from "lucide-react";
import BrandIcon from "./BrandIcon";
import { supabase } from "../lib/supabase";

const authFeatures = [
  {
    icon: CalendarDays,
    title: "Plan",
    description: "Keep daily targets in view.",
  },
  {
    icon: BookOpen,
    title: "Journal",
    description: "Capture decisions and outcomes.",
  },
  {
    icon: ChartNoAxesCombined,
    title: "Review",
    description: "Learn from your performance.",
  },
];

function getAuthLinkError() {
  const params = new URLSearchParams(window.location.hash.slice(1));

  if (params.get("error_code") === "otp_expired") {
    return "That email link has expired. Sign in with your password, or register again to request a fresh confirmation email.";
  }

  if (params.get("error") === "access_denied") {
    return "That email link is invalid or has expired. Sign in with your password, or request a new confirmation email.";
  }

  return "";
}

export default function Auth({ theme = "terminal" }) {
  const [isLogin, setIsLogin] = useState(true);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [authLinkError] = useState(getAuthLinkError);

  async function handleSubmit(event) {
    event.preventDefault();
    setLoading(true);
    setMessage("");

    try {
      if (isLogin) {
        const { error } = await supabase.auth.signInWithPassword({
          email,
          password,
        });

        if (error) throw error;
        setMessage("Login successful!");
      } else {
        const { error } = await supabase.auth.signUp({
          email,
          password,
        });

        if (error) throw error;

        setMessage(
          "Registration successful. Check your email if confirmation is required."
        );
      }
    } catch (error) {
      setMessage(error.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="auth-page">
      <section className="auth-hero" aria-labelledby="auth-hero-title">
        <div className="auth-hero-kicker">
          <span className="auth-hero-indicator" aria-hidden="true" />
          BUILT FOR CONSISTENT EXECUTION
        </div>

        <div className="auth-hero-copy">
          <span className="auth-hero-eyebrow">YOUR TRADING DESK</span>
          <h2 id="auth-hero-title">
            Plan with clarity.
            <br />
            Trade with purpose.
          </h2>
          <p>
            Keep your daily execution plan, trade journal, and performance
            insights in one focused workspace.
          </p>
        </div>

        <div className="auth-feature-list" aria-label="LalaTrack features">
          {authFeatures.map(({ icon: Icon, title, description }) => (
            <div className="auth-feature-card" key={title}>
              <span className="auth-feature-icon" aria-hidden="true">
                <Icon size={17} />
              </span>
              <span className="auth-feature-copy">
                <strong>{title}</strong>
                <small>{description}</small>
              </span>
            </div>
          ))}
        </div>

        <p className="auth-hero-footer">
          Clarity for your process. Confidence in your review.
        </p>
      </section>

      <form className="auth-card" onSubmit={handleSubmit}>
        <div className="auth-brand">
          <BrandIcon theme={theme} />
          <div>
            <span className="auth-brand-label">PRIVATE TRADING WORKSPACE</span>
            <h1>LalaTrack</h1>
          </div>
        </div>

        <div className="auth-intro">
          <h2>{isLogin ? "Welcome back" : "Create your account"}</h2>
          <p>
            {isLogin
              ? "Sign in to review your trades and stay on plan."
              : "Create an account to start tracking your trading."}
          </p>
        </div>

        {authLinkError && (
          <div className="auth-link-alert" role="alert">
            <CircleAlert size={18} />
            <p>{authLinkError}</p>
          </div>
        )}

        <div className="auth-field">
          <label htmlFor="auth-email">Email address</label>
          <input
            id="auth-email"
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="you@example.com"
            autoComplete="email"
            required
          />
        </div>

        <div className="auth-field">
          <label htmlFor="auth-password">Password</label>
          <input
            id="auth-password"
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            placeholder="Enter your password"
            autoComplete={isLogin ? "current-password" : "new-password"}
            minLength={6}
            required
          />
        </div>

        {message && <p className="auth-message">{message}</p>}

        <button type="submit" disabled={loading}>
          {loading
            ? "Please wait..."
            : isLogin
              ? "Sign In"
              : "Create Account"}
        </button>

        <p className="auth-switch-row">
          {isLogin
            ? "Don't have an account?"
            : "Already have an account?"}{" "}
          <button
            type="button"
            className="auth-switch"
            onClick={() => {
              setIsLogin(!isLogin);
              setMessage("");
            }}
          >
            {isLogin ? "Register" : "Sign In"}
          </button>
        </p>
      </form>
    </div>
  );
}
