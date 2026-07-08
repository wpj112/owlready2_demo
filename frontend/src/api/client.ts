import axios from 'axios'

const hostname = window.location.hostname || '127.0.0.1'
const protocol = window.location.protocol || 'http:'

export const api = axios.create({
  baseURL: `${protocol}//${hostname}:28100/api`,
})
