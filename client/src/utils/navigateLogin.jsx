import { Navigate } from "react-router-dom";

export default function navigateToLoginForToken(token){
  if (!token) {
    return <Navigate to="/login" replace />;
  }
}