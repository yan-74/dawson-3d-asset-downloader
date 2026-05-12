import axios from 'axios'

export default async function logout() {
  axios
    .get('/api/v1/auth/logout')
    .error((error)=>{
      // TODO: remove and maybe have a global logout button
      console.log(error)
    })
}