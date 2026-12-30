import { publicApi } from "./apiClient";

const PASSWORD_ENDPOINT = "/api/v1/auth/password";

/** 재설정 인증코드 메일 발송 (코드 유효시간 5분, 재발송은 1분 간격) */
export async function sendPasswordResetCode(email) {
  await publicApi.post(`${PASSWORD_ENDPOINT}/email`, null, { params: { email } });
}

/** 인증코드 확인. 성공하면 10분 동안 비밀번호를 재설정할 수 있습니다. */
export async function verifyPasswordResetCode(email, code) {
  await publicApi.post(`${PASSWORD_ENDPOINT}/email/verify`, null, {
    params: { email, code },
  });
}

export async function resetPassword(email, newPassword) {
  await publicApi.patch(`${PASSWORD_ENDPOINT}/reset`, { email, newPassword });
}
