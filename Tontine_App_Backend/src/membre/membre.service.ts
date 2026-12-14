import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Not, Repository } from 'typeorm';
import { ConfigService } from '@nestjs/config';
import { Membre } from './entities/membre.entity';
import { Portefeuille } from '../portefeuille/entities/portefeuille.entity';
import { Role, StatutMembre } from '../common/enums';
import { PaysService } from '../pays/pays.service';
import {
  estPhoneValide,
  normaliserPhone,
} from '../common/utils/telephone.util';
import { UpdateMembreDto } from './dto/update-membre.dto';

/**
 * Service des membres. La création est assurée par AuthService (inscription).
 * Ce service expose les opérations CRUD protégées par rôles.
 */
@Injectable()
export class MembreService {
  constructor(
    @InjectRepository(Membre) private readonly membreRepo: Repository<Membre>,
    @InjectRepository(Portefeuille)
    private readonly portefeuilleRepo: Repository<Portefeuille>,
    private readonly config: ConfigService,
    private readonly paysService: PaysService,
  ) {}

  findAll(): Promise<Membre[]> {
    return this.membreRepo.find();
  }

  async findOne(id: number): Promise<Membre> {
    const membre = await this.membreRepo.findOneBy({ id });
    if (!membre) {
      throw new NotFoundException(`Membre introuvable : ${id}.`);
    }
    return membre;
  }

  /**
   * Mise à jour partielle d'un membre. Ne touche pas au password ni au codeRetrait
   * (ces opérations passent par /auth/changer-password et /auth/code-retrait).
   * Le rôle et le statut ne sont pas modifiables ici (retirés de UpdateMembreDto).
   */
  async update(id: number, dto: UpdateMembreDto): Promise<Membre> {
    const payload: Partial<Membre> = {};
    if (dto.nom !== undefined) payload.nom = dto.nom;
    if (dto.phone !== undefined) {
      payload.phone = await this.numeroLibre(id, dto.phone);
    }
    if (Object.keys(payload).length > 0) {
      await this.membreRepo.update(id, payload);
    }
    return this.findOne(id);
  }

  /** Numéro au format du pays du membre, refusé s'il appartient à un autre. */
  private async numeroLibre(id: number, saisi: string): Promise<string> {
    const { codePays } = await this.findOne(id);
    const pays = await this.paysService.trouver(codePays);
    const phone = normaliserPhone(saisi, pays);
    if (!estPhoneValide(phone, pays)) {
      throw new BadRequestException(
        `Numéro invalide pour ce pays : ${pays.longueurNumero} chiffres attendus (sans l'indicatif +${pays.indicatif}).`,
      );
    }
    if (await this.membreRepo.existsBy({ phone, id: Not(id) })) {
      throw new ConflictException('Un autre membre utilise déjà ce numéro.');
    }
    return phone;
  }

  /**
   * Utilisé uniquement en interne (AuthService) pour créer l'admin via le seed
   * et pour l'inscription. Ne pas exposer dans le controller public.
   */
  async creerAvecPortefeuille(
    nom: string,
    phone: string,
    codePays: string,
    hashedPassword: string,
    role: Role = Role.MEMBRE,
    statut: StatutMembre = StatutMembre.ACTIF,
  ): Promise<Membre> {
    return this.membreRepo.manager.transaction(async (manager) => {
      const mRepo = manager.getRepository(Membre);
      const pRepo = manager.getRepository(Portefeuille);

      const membre = mRepo.create({
        nom,
        phone,
        codePays,
        password: hashedPassword,
        role,
        statut,
      });
      const saved = await mRepo.save(membre);

      await pRepo.save(
        pRepo.create({
          soldeCotisation: 0,
          soldeEpargne: 0,
          soldeBloque: 0,
          membre: saved,
        }),
      );

      return saved;
    });
  }
}
