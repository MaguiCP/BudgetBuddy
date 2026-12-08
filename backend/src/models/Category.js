class Category {
  constructor(name, type, userId) {
    this.name = name;
    this.type = type || 'expense';
    this.userId = userId;
    this.createdAt = new Date().toISOString();
  }
}

export default Category;
