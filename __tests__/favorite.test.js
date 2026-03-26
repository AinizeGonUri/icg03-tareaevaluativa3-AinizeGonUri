const request = require('supertest');
const express = require('express');

// Mock de Prisma
const mockPrisma = {
  movie: {
    findFirst: jest.fn(),
    updateMany: jest.fn(),
    findUnique: jest.fn(),
  },
};
jest.mock('../lib/prisma', () => mockPrisma);

// Mock del middleware de auth
jest.mock('../middleware/authMiddleware', () => {
  return (req, res, next) => {
    req.user = { userId: 'user-123' };
    next();
  };
});

const { toggleFavorite } = require('../controllers/movieController');

describe('Favoritos - toggleFavorite', () => {
  let app;

  beforeEach(() => {
    app = express();
    app.use(express.json());
    
    const authMiddleware = require('../middleware/authMiddleware');
    app.patch('/api/movies/:id/favorite', authMiddleware, toggleFavorite);
    
    jest.clearAllMocks();
  });

  it('debe marcar una película como favorita', async () => {
    const movieId = 'movie-123';
    
    // Mock: la película existe y NO es favorita
    mockPrisma.movie.findFirst.mockResolvedValue({
      id: movieId,
      title: 'Inception',
      isFavorite: false,
      ownerId: 'user-123',
    });

    // Mock: updateMany retorna count: 1 (1 película actualizada)
    mockPrisma.movie.updateMany.mockResolvedValue({ count: 1 });

    // Mock: findUnique retorna la película actualizada
    mockPrisma.movie.findUnique.mockResolvedValue({
      id: movieId,
      title: 'Inception',
      isFavorite: true,  // Ahora es favorita
      ownerId: 'user-123',
    });

    const response = await request(app)
      .patch(`/api/movies/${movieId}/favorite`)
      .expect(200);

    expect(response.body.movie.isFavorite).toBe(true);
    expect(response.body.message).toBe('Añadido a favoritos');
  });

  it('debe desmarcar una película de favorita', async () => {
    const movieId = 'movie-123';

    mockPrisma.movie.findFirst.mockResolvedValue({
      id: movieId,
      title: 'Inception',
      isFavorite: true,  // Ya es favorita
      ownerId: 'user-123',
    });

    mockPrisma.movie.updateMany.mockResolvedValue({ count: 1 });

    mockPrisma.movie.findUnique.mockResolvedValue({
      id: movieId,
      title: 'Inception',
      isFavorite: false,  // Ahora no es favorita
      ownerId: 'user-123',
    });

    const response = await request(app)
      .patch(`/api/movies/${movieId}/favorite`)
      .expect(200);

    expect(response.body.movie.isFavorite).toBe(false);
    expect(response.body.message).toBe('Removido de favoritos');
  });

  it('debe retornar 404 si la película no existe', async () => {
    mockPrisma.movie.findFirst.mockResolvedValue(null);

    const response = await request(app)
      .patch('/api/movies/movie-invalid/favorite')
      .expect(404);

    expect(response.body.error).toBe('Película no encontrada');
  });

  it('debe retornar 404 si la película no pertenece al usuario', async () => {
    const movieId = 'movie-123';

    mockPrisma.movie.findFirst.mockResolvedValue(null);

    const response = await request(app)
      .patch(`/api/movies/${movieId}/favorite`)
      .expect(404);

    expect(response.body.error).toBe('Película no encontrada');
  });
});
