// Qui passe d'abord quand le PC est chargé : la partie en cours avant les essais de l'atelier.
// Sous Windows, les programmes lancés par un programme qui cède cèdent aussi. Ailleurs, passer devant demande des droits que LAIP n'a pas : sans effet.
import { constants, setPriority } from 'node:os';

const { PRIORITY_ABOVE_NORMAL, PRIORITY_BELOW_NORMAL, PRIORITY_NORMAL } = constants.priority;
const regler = (pid, p) => { if (pid) try { setPriority(pid, p); } catch { /* droits insuffisants, ou programme déjà fini */ } };
export const passerDevant = (pid) => regler(pid, PRIORITY_ABOVE_NORMAL);
export const ordinaire = (pid) => regler(pid, PRIORITY_NORMAL); // la voix : elle ne doit ni traîner, ni ralentir la partie
export const ceder = (pid) => regler(pid, PRIORITY_BELOW_NORMAL);
