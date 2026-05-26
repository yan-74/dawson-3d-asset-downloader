import axios from 'axios'

export default async function logout(setTokenAndResetProjects) {
  axios
    .get('/api/v1/auth/logout')
    .then(() => {
      setTokenAndResetProjects(undefined)
    })
    .catch((error) => {
      // TODO: remove and maybe have a global logout button
      console.log(error)
    })
}