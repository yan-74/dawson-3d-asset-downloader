import dotenv from 'dotenv';
import axios from 'axios';

dotenv.config();

// const token = ""; // You would need to implement a function to get the token using SG_USERNAME and SG_PASSWORD

export const sgRequest = async (token, endpoint, data) => {
    //get token somehow
    const response = await axios.post(
        `${process.env.SG_URL}${endpoint}`,
        data,
        {
            headers:{
                Authorization: `Bearer ${token}`,
                "Content-Type": "application/vnd+shotgun.api3_array+json"
            }
        }
    );
    return response.data;
}