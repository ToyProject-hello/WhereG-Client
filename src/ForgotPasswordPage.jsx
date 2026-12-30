import { useEffect, useRef, useState } from "react";
import { FaLock } from "react-icons/fa";
import { FiChevronLeft, FiEye, FiEyeOff } from "react-icons/fi";
import { HiOutlineMail } from "react-icons/hi";

import {
  resetPassword,
  sendPasswordResetCode,
  verifyPasswordResetCode,
} from "./lib/passwordResetApi";

const CODE_LENGTH = 6;
const CODE_TTL_SECONDS = 300;
const RESEND_COOLDOWN_SECONDS = 60;
const EMPTY_CODE = Array(CODE_LENGTH).fill("");

// 서버(ResetPasswordRequest)의 비밀번호 규칙과 동일해야 합니다.
const PASSWORD_RULE =
  /^(?=.*[A-Za-z])(?=.*\d)(?=.*[@$!%*#?&])[A-Za-z\d@$!%*#?&]{8,}$/;

function getSendErrorMessage(error) {
  switch (error.response?.status) {
    case 400:
      return "올바른 이메일 형식이 아닙니다.";
    case 404:
      return "가입되지 않은 이메일입니다.";
    case 429:
      return "인증 메일은 1분에 한 번만 보낼 수 있습니다. 잠시 후 다시 시도해 주세요.";
    default:
      return "인증 메일 전송에 실패했습니다. 잠시 후 다시 시도해 주세요.";
  }
}

function getVerifyErrorMessage(error) {
  switch (error.response?.status) {
    case 400:
      return "인증번호가 올바르지 않습니다.";
    case 401:
      return "인증번호가 만료되었습니다. 재발송 후 다시 입력해 주세요.";
    default:
      return "인증 처리 중 오류가 발생했습니다. 잠시 후 다시 시도해 주세요.";
  }
}

function PasswordField({ id, label, placeholder, value, onChange }) {
  const [visible, setVisible] = useState(false);

  return (
    <div className="auth-field">
      <label htmlFor={id}>{label}</label>
      <div className="auth-input-box">
        <FaLock className="auth-input-icon auth-lock-icon" size={17} />
        <input
          id={id}
          type={visible ? "text" : "password"}
          autoComplete="new-password"
          placeholder={placeholder}
          value={value}
          onChange={(event) => onChange(event.target.value)}
        />
        <button
          type="button"
          className="auth-eye-btn"
          aria-label={visible ? "비밀번호 숨기기" : "비밀번호 보기"}
          onClick={() => setVisible((current) => !current)}
        >
          {visible ? <FiEye size={21} /> : <FiEyeOff size={21} />}
        </button>
      </div>
    </div>
  );
}

export default function ForgotPasswordPage({ onBackToLogin }) {
  const [step, setStep] = useState("email"); // email → code → password → done
  const [email, setEmail] = useState("");
  const [code, setCode] = useState(EMPTY_CODE);
  const [password, setPassword] = useState("");
  const [passwordConfirm, setPasswordConfirm] = useState("");
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [sentAt, setSentAt] = useState(0);
  const [now, setNow] = useState(0);
  const codeInputRefs = useRef([]);

  useEffect(() => {
    if (step !== "code") return undefined;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [step]);

  const elapsed = Math.max(0, Math.floor((now - sentAt) / 1000));
  const remaining = Math.max(0, CODE_TTL_SECONDS - elapsed);
  const resendWait = Math.max(0, RESEND_COOLDOWN_SECONDS - elapsed);
  const minute = String(Math.floor(remaining / 60)).padStart(2, "0");
  const second = String(remaining % 60).padStart(2, "0");

  const canSend = email.trim() !== "" && !isSubmitting;
  const canVerify = code.every(Boolean) && remaining > 0 && !isSubmitting;
  const canReset = password !== "" && passwordConfirm !== "" && !isSubmitting;

  async function submit(action, onError) {
    if (isSubmitting) return;
    setIsSubmitting(true);
    setError("");
    try {
      await action();
    } catch (err) {
      console.error("비밀번호 재설정 요청 실패:", err);
      onError(err);
    } finally {
      setIsSubmitting(false);
    }
  }

  function sendCode() {
    const normalizedEmail = email.trim().toLowerCase();

    return submit(
      async () => {
        await sendPasswordResetCode(normalizedEmail);
        const sentTime = Date.now();
        setEmail(normalizedEmail);
        setCode(EMPTY_CODE);
        setSentAt(sentTime);
        setNow(sentTime);
        setStep("code");
      },
      (err) => setError(getSendErrorMessage(err))
    );
  }

  function handleEmailSubmit(event) {
    event.preventDefault();
    if (canSend) sendCode();
  }

  function handleCodeSubmit(event) {
    event.preventDefault();
    if (!canVerify) return;

    submit(
      async () => {
        await verifyPasswordResetCode(email, code.join(""));
        setPassword("");
        setPasswordConfirm("");
        setStep("password");
      },
      (err) => setError(getVerifyErrorMessage(err))
    );
  }

  function handlePasswordSubmit(event) {
    event.preventDefault();
    if (!canReset) return;

    if (!PASSWORD_RULE.test(password)) {
      setError(
        "비밀번호는 영문, 숫자, 특수문자(@$!%*#?&)를 포함하여 8자 이상이어야 합니다."
      );
      return;
    }
    if (password !== passwordConfirm) {
      setError("비밀번호가 일치하지 않습니다.");
      return;
    }

    submit(
      async () => {
        await resetPassword(email, password);
        setStep("done");
      },
      (err) => {
        if (err.response?.status === 401) {
          setStep("email");
          setError("인증 시간이 만료되었습니다. 이메일 인증을 다시 진행해 주세요.");
        } else {
          setError("비밀번호 변경 중 오류가 발생했습니다. 잠시 후 다시 시도해 주세요.");
        }
      }
    );
  }

  // 한 글자 입력과 인증번호 전체 붙여넣기를 함께 처리합니다.
  function fillCode(index, value) {
    const digits = value.replace(/\D/g, "").slice(0, CODE_LENGTH - index);
    if (value !== "" && digits === "") return;

    setError("");
    setCode((current) => {
      const next = [...current];
      if (digits === "") next[index] = "";
      [...digits].forEach((digit, offset) => {
        next[index + offset] = digit;
      });
      return next;
    });

    if (digits) {
      const nextIndex = Math.min(index + digits.length, CODE_LENGTH - 1);
      codeInputRefs.current[nextIndex]?.focus();
    }
  }

  function handleCodeKeyDown(index, event) {
    if (event.key !== "Backspace" || code[index] || index === 0) return;
    event.preventDefault();
    fillCode(index - 1, "");
    codeInputRefs.current[index - 1]?.focus();
  }

  function goBack() {
    setError("");
    if (step === "email") {
      onBackToLogin();
    } else {
      setStep("email");
    }
  }

  const errorMessage = error && (
    <p className="login-error" role="alert">
      {error}
    </p>
  );

  return (
    <div className="auth-page">
      <div className="auth-card forgot-card">
        {step !== "done" && (
          <button
            type="button"
            className="auth-back-btn"
            aria-label={step === "email" ? "로그인으로 돌아가기" : "이메일 다시 입력하기"}
            onClick={goBack}
          >
            <FiChevronLeft />
          </button>
        )}

        <h1 className="auth-title">비밀번호 찾기</h1>

        {step === "email" && (
          <>
            <form className="auth-form" onSubmit={handleEmailSubmit}>
              <div className="auth-field">
                <label htmlFor="reset-email">이메일</label>
                <div className="auth-input-box">
                  <HiOutlineMail className="auth-input-icon" size={23} />
                  <input
                    id="reset-email"
                    type="email"
                    autoComplete="email"
                    placeholder="가입한 이메일 주소를 입력해 주세요."
                    value={email}
                    onChange={(event) => {
                      setEmail(event.target.value);
                      setError("");
                    }}
                  />
                </div>
              </div>

              {errorMessage}

              <button
                type="submit"
                className={`auth-primary-btn ${canSend ? "active" : ""}`}
                disabled={!canSend}
              >
                {isSubmitting ? "보내는 중..." : "인증번호 보내기"}
              </button>
            </form>

            <div className="or-divider">
              <span />
              <strong>또는</strong>
              <span />
            </div>

            <button type="button" className="auth-outline-btn" onClick={onBackToLogin}>
              로그인 페이지로 돌아가기
            </button>
          </>
        )}

        {step === "code" && (
          <form className="auth-form" onSubmit={handleCodeSubmit}>
            <div className="email-info">
              <HiOutlineMail size={20} />
              <span>
                인증번호가 <span className="email-highlight">{email}</span>로 발송되었습니다.
              </span>
            </div>

            <div className="code-inputs">
              {code.map((digit, index) => (
                <input
                  key={index}
                  type="text"
                  inputMode="numeric"
                  autoComplete={index === 0 ? "one-time-code" : "off"}
                  aria-label={`인증번호 ${index + 1}번째 자리`}
                  value={digit}
                  ref={(element) => {
                    codeInputRefs.current[index] = element;
                  }}
                  onFocus={(event) => event.target.select()}
                  onChange={(event) => fillCode(index, event.target.value)}
                  onKeyDown={(event) => handleCodeKeyDown(index, event)}
                />
              ))}
            </div>

            <div className="timer-row">
              <span>인증번호는 5분간 유효합니다.</span>
              <span className="timer">
                {minute}:{second}
              </span>
            </div>

            <div className="resend-row">
              <span>이메일을 받지 못하셨나요?</span>
              <button
                type="button"
                className="resend-btn"
                disabled={resendWait > 0 || isSubmitting}
                onClick={sendCode}
              >
                {resendWait > 0 ? `재발송 (${resendWait}초 후)` : "재발송"}
              </button>
            </div>

            {errorMessage}

            <button
              type="submit"
              className={`auth-primary-btn ${canVerify ? "active" : ""}`}
              disabled={!canVerify}
            >
              인증하기
            </button>
          </form>
        )}

        {step === "password" && (
          <form className="auth-form" onSubmit={handlePasswordSubmit}>
            <PasswordField
              id="reset-password"
              label="새 비밀번호"
              placeholder="새 비밀번호를 입력해 주세요."
              value={password}
              onChange={(value) => {
                setPassword(value);
                setError("");
              }}
            />
            <PasswordField
              id="reset-password-confirm"
              label="새 비밀번호 확인"
              placeholder="비밀번호를 한 번 더 입력해 주세요."
              value={passwordConfirm}
              onChange={(value) => {
                setPasswordConfirm(value);
                setError("");
              }}
            />

            {errorMessage}

            <button
              type="submit"
              className={`auth-primary-btn ${canReset ? "active" : ""}`}
              disabled={!canReset}
            >
              비밀번호 변경
            </button>
          </form>
        )}

        {step === "done" && (
          <div className="auth-form">
            <p className="auth-success-text" role="status">
              비밀번호가 변경되었습니다. 새 비밀번호로 로그인해 주세요.
            </p>
            <button
              type="button"
              className="auth-primary-btn active"
              onClick={onBackToLogin}
            >
              로그인하러 가기
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
