# 어딨G (WhereG)

GSM 학생들을 위한 분실물 신고·제보 웹 서비스입니다.
잃어버린 물건은 **신고**하고, 주운 물건은 **제보**해 주인을 찾을 수 있도록 돕습니다.

이 저장소는 프론트엔드이며, 백엔드는 [WhereG-Server](https://github.com/ToyProject-hello/WhereG-Server)에 있습니다.

## 주요 기능

- **회원**: 이메일 인증 회원가입, 로그인, 비밀번호 찾기·변경, 회원탈퇴
- **분실물 신고·제보**: 사진과 함께 게시글 등록, 목록·상세 조회, 검색, 삭제
- **댓글·답글**: 게시글에 댓글과 답글 등록, 삭제

### 개발 중

아래 기능은 화면만 구현되어 있으며, 아직 서버에 저장되지 않습니다.

- 공지
- 게시글 수정과 완료 처리, 알림

## 기술 스택

| 구분 | 기술 |
|---|---|
| Frontend | React 19, Vite, JavaScript, Axios |
| Backend | Java 21, Spring Boot, Spring Security (JWT), JPA, MySQL, Redis |
| Infra | Docker, GitHub Actions, Cloudinary (이미지 저장) |

## 실행 방법

```bash
npm install
npm run dev
```

`http://localhost:5173`에서 확인할 수 있습니다. API를 사용하려면 백엔드 서버가 필요합니다.
프로젝트 루트에 `.env.local` 파일을 만들어 서버 주소를 지정하세요.

```
VITE_API_URL=http://localhost:8080
```

## 폴더 구조

```
src/            로그인·회원가입·비밀번호 찾기 화면
src/lib/        API 클라이언트, 이미지 업로드
src home/       홈, 신고·제보, 공지 화면
```

## 팀원

강민우, 정성원, 최형지, 양지우, 추혜인, 정하승
