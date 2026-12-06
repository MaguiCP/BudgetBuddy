import { nextId } from '../utils/id.js';

class User {
  constructor(username, password, email, role) {
    this.id = nextId();
    this.username = username;
    this.password = password;
    this.email = email;
    this.role = role || 'user';
  }
}

export default User;
