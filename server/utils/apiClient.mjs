import dotenv from 'dotenv';
import axios from 'axios';

// Load environment variables for ShotGrid API configuration.
dotenv.config();

const url = process.env.SG_URL || "https://dawsonsite.shotgunstudio.com/api/v1"

export const sgRequest = async (token, endpoint, data) => {
    //get token somehow
    const response = await axios.post(
        `${url}${endpoint}`,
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