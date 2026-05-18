import logout from "../utils/logout";

export default function Logout({ setTokenAndResetProjects }) {
  return (
    <section className="logout-wrap">
      <button
        className="logout-btn"
        onClick={() => {
          logout(setTokenAndResetProjects);
        }}
      >
        Logout
      </button>
    </section>
  )
}