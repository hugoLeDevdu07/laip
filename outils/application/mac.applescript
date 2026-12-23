-- L'application Mac : elle lance le serveur, ouvre la page, et l'arrête quand on la quitte.
property numero : ""

on laip(ordre)
	return do shell script quoted form of (POSIX path of (path to resource "laip.sh")) & " " & ordre
end laip

on run
	set numero to laip("demarrer")
end run

-- Un clic sur l'icône du Dock rouvre la page.
on reopen
	laip("ouvrir")
end reopen

on idle
	if numero is "" then return 2
	set etat to laip("etat " & numero)
	if etat is "marche" then return 2
	set numero to ""
	if etat is not "0" then display dialog "LAIP s'est arrêté à cause d'une erreur. Le détail est dans Bibliothèque/Application Support/LAIP/lanceur.log." buttons {"OK"} default button 1 with icon caution
	quit
	return 2
end idle

on quit
	if numero is not "" then laip("arreter " & numero)
	set numero to ""
	continue quit
end quit
