import axios from 'axios'

export default async function refreshToken(){
  return axios.get(
      "/api/v1/auth/refresh",
      {
        //send my cookies
        withCredentials: true  
      }
    ).then((response)=>{
      //if null, assume that user has not authenticate on the server yet
      return response.data.token;
  })
}