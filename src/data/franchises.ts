import { FranchiseId, FranchiseMeta } from '../types/auction';

export const FRANCHISES: FranchiseMeta[] = [
  {
    id: 'CSK',
    name: 'Chennai Super Kings',
    shortName: 'Super Kings',
    color: '#FACC15',
    secondaryColor: '#1E3A8A',
    miniPurse2027: 28.05,
    miniSquadCount2027: 19,
    titles: 5,
    city: 'Chennai',
  },
  {
    id: 'MI',
    name: 'Mumbai Indians',
    shortName: 'Indians',
    color: '#2563EB',
    secondaryColor: '#F59E0B',
    miniPurse2027: 30.25,
    miniSquadCount2027: 16,
    titles: 5,
    city: 'Mumbai',
  },
  {
    id: 'RCB',
    name: 'Royal Challengers Bengaluru',
    shortName: 'Challengers',
    color: '#DC2626',
    secondaryColor: '#F59E0B',
    miniPurse2027: 14.15,
    miniSquadCount2027: 20,
    titles: 1,
    city: 'Bengaluru',
  },
  {
    id: 'KKR',
    name: 'Kolkata Knight Riders',
    shortName: 'Knight Riders',
    color: '#6D28D9',
    secondaryColor: '#FACC15',
    miniPurse2027: 41.65,
    miniSquadCount2027: 17,
    titles: 3,
    city: 'Kolkata',
  },
  {
    id: 'SRH',
    name: 'Sunrisers Hyderabad',
    shortName: 'Sunrisers',
    color: '#EA580C',
    secondaryColor: '#0F172A',
    miniPurse2027: 40.15,
    miniSquadCount2027: 18,
    titles: 1,
    city: 'Hyderabad',
  },
  {
    id: 'RR',
    name: 'Rajasthan Royals',
    shortName: 'Royals',
    color: '#DB2777',
    secondaryColor: '#1E3A8A',
    miniPurse2027: 27.05,
    miniSquadCount2027: 19,
    titles: 1,
    city: 'Jaipur',
  },
  {
    id: 'DC',
    name: 'Delhi Capitals',
    shortName: 'Capitals',
    color: '#1D4ED8',
    secondaryColor: '#EF4444',
    miniPurse2027: 39.50,
    miniSquadCount2027: 16,
    titles: 0,
    city: 'Delhi',
  },
  {
    id: 'PBKS',
    name: 'Punjab Kings',
    shortName: 'Kings',
    color: '#E11D48',
    secondaryColor: '#CBD5E1',
    miniPurse2027: 18.60,
    miniSquadCount2027: 19,
    titles: 0,
    city: 'Mullanpur',
  },
  {
    id: 'LSG',
    name: 'Lucknow Super Giants',
    shortName: 'Super Giants',
    color: '#0284C7',
    secondaryColor: '#F97316',
    miniPurse2027: 47.45,
    miniSquadCount2027: 18,
    titles: 0,
    city: 'Lucknow',
  },
  {
    id: 'GT',
    name: 'Gujarat Titans',
    shortName: 'Titans',
    color: '#1E293B',
    secondaryColor: '#F59E0B',
    miniPurse2027: 8.75,
    miniSquadCount2027: 22,
    titles: 1,
    city: 'Ahmedabad',
  },
];

export const FRANCHISE_MAP: Record<FranchiseId, FranchiseMeta> = FRANCHISES.reduce(
  (acc, f) => {
    acc[f.id] = f;
    return acc;
  },
  {} as Record<FranchiseId, FranchiseMeta>
);

export const RETENTION_SLABS = [18, 14, 11, 18, 14, 4] as const;

export const MEGA_PURSE = 120;
export const MAX_SQUAD_SIZE = 25;
export const MAX_OVERSEAS_SQUAD = 8;
export const MAX_OVERSEAS_PLAYING12 = 4;
