import { NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { ScoreService } from './score.service';
import { Membre } from '../membre/entities/membre.entity';
import { ScoreFiabilite } from './entities/score-fiabilite.entity';
import { ParametreSystemeService } from '../parametre-systeme/parametre-systeme.service';
import { fournisseurPaysServiceFaux } from '../pays/pays-service.faux';
import { Role, StatutMembre } from '../common/enums';

/** Valeurs des paramètres `score_*` (celles du seed). */
const PARAMETRES: Record<string, number> = {
  score_periode_mois: 6,
  score_poids_regularite: 50,
  score_poids_cycles_boucles: 20,
  score_poids_retraits: 15,
  score_poids_anciennete: 10,
  score_poids_projets: 5,
  score_points_par_retrait_penalise: 5,
  score_seuil_correct: 40,
  score_seuil_fiable: 70,
  score_seuil_tres_fiable: 85,
};

describe('ScoreService', () => {
  let service: ScoreService;
  const membreRepo = { findOne: jest.fn(), find: jest.fn(), query: jest.fn() };
  const scoreRepo = { find: jest.fn(), query: jest.fn() };
  const parametres = {
    getNumber: jest.fn((cle: string) =>
      cle in PARAMETRES
        ? Promise.resolve(PARAMETRES[cle])
        : Promise.reject(new Error(`Paramètre système introuvable : ${cle}`)),
    ),
  };

  /** Réponses des 3 requêtes de `lireDonnees` : cycles, retraits, projets. */
  function brancherDonnees(
    cycles: { dus: string; payes: string; boucle: boolean }[],
    retraits: number,
    objectifAtteint: boolean,
  ) {
    membreRepo.query
      .mockResolvedValueOnce(cycles)
      .mockResolvedValueOnce([{ total: String(retraits) }])
      .mockResolvedValueOnce([{ atteint: objectifAtteint }]);
  }

  beforeEach(async () => {
    jest.clearAllMocks();
    membreRepo.findOne.mockResolvedValue(
      Object.assign(new Membre(), {
        id: 7,
        statut: StatutMembre.ACTIF,
        dateInscription: new Date('2020-01-01T12:00:00Z'),
      }),
    );
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        fournisseurPaysServiceFaux,
        ScoreService,
        { provide: `${Membre.name}Repository`, useValue: membreRepo },
        { provide: `${ScoreFiabilite.name}Repository`, useValue: scoreRepo },
        { provide: ParametreSystemeService, useValue: parametres },
      ],
    }).compile();
    service = module.get(ScoreService);
  });

  it('calcule le score depuis les données de la base', async () => {
    brancherDonnees([{ dus: '31', payes: '31', boucle: true }], 0, true);

    const r = await service.scoreActuel(7);

    expect(r.score).toBe(100);
    expect(r.niveau).toBe('tres_fiable');
    // Les requêtes sont limitées au membre demandé.
    const [, valeurs] = membreRepo.query.mock.calls[0] as [string, unknown[]];
    expect(valeurs[0]).toBe(7);
  });

  it('nouveau membre sans cycle terminé : en construction', async () => {
    brancherDonnees([], 0, false);
    const r = await service.scoreActuel(7);
    expect(r).toMatchObject({ score: null, niveau: 'en_construction' });
  });

  it('404 si le membre n’existe pas', async () => {
    membreRepo.findOne.mockResolvedValueOnce(null);
    await expect(service.scoreActuel(99)).rejects.toThrow(NotFoundException);
  });

  it('aucun paramètre en dur : un paramètre absent fait échouer', async () => {
    parametres.getNumber.mockRejectedValueOnce(new Error('introuvable'));
    await expect(service.scoreActuel(7)).rejects.toThrow('introuvable');
  });

  it('vue admin : score actuel + historique du plus ancien au plus récent', async () => {
    brancherDonnees([{ dus: '31', payes: '31', boucle: true }], 0, true);
    scoreRepo.find.mockResolvedValueOnce([
      { date: '2026-12-14', score: 90, niveau: 'tres_fiable' },
      { date: '2026-12-13', score: 80, niveau: 'fiable' },
    ]);

    const r = await service.scoreAdmin(7);

    expect(r.actuel.score).toBe(100);
    expect(r.historique.map((h) => h.date)).toEqual([
      '2026-12-13',
      '2026-12-14',
    ]);
  });

  it('historique de nuit : une ligne par membre, remplacée si recalculée', async () => {
    membreRepo.find.mockResolvedValueOnce([{ id: 7 }]);
    brancherDonnees([{ dus: '31', payes: '0', boucle: false }], 0, false);

    const n = await service.enregistrerHistorique();

    expect(n).toBe(1);
    expect(membreRepo.find).toHaveBeenCalledWith(
      expect.objectContaining({ where: { role: Role.MEMBRE } }),
    );
    const [sql, valeurs] = scoreRepo.query.mock.calls[0] as [string, unknown[]];
    expect(sql).toContain('ON CONFLICT (membre_id, date) DO UPDATE');
    expect(valeurs[0]).toBe(7);
  });
});
