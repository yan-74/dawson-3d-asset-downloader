import logout from "../utils/logout";

export default function Logout({setTokenAndResetProjects}){
  return (
    <section>
      <button onClick={()=>{
        logout(setTokenAndResetProjects)
        }}>Logout</button>
    </section>
  )
}