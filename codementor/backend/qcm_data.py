"""
QCM de niveau — Questions par langage + questions générales.
Structure : { id, language, level, question, options: {A,B,C,D}, correct }

Pour chaque session : 3 questions générales + 5 spécifiques au langage choisi
= 8 questions tirées aléatoirement.
"""

# ─── Questions générales (algorithmique / structures de données) ──────────────

GENERAL = [
    {
        "id": "g1", "language": "general", "level": "Débutant",
        "question": "Quelle est la complexité temporelle d'une recherche linéaire dans un tableau de n éléments ?",
        "options": {"A": "O(1)", "B": "O(log n)", "C": "O(n)", "D": "O(n²)"},
        "correct": "C",
    },
    {
        "id": "g2", "language": "general", "level": "Débutant",
        "question": "Quelle structure de données utilise le principe FIFO (First In, First Out) ?",
        "options": {"A": "Pile (Stack)", "B": "File (Queue)", "C": "Arbre binaire", "D": "Liste chaînée"},
        "correct": "B",
    },
    {
        "id": "g3", "language": "general", "level": "Débutant",
        "question": "Un algorithme O(1) signifie que son temps d'exécution :",
        "options": {
            "A": "Augmente linéairement avec la taille des données",
            "B": "Double à chaque itération",
            "C": "Est constant, quelle que soit la taille des données",
            "D": "Dépend du processeur",
        },
        "correct": "C",
    },
    {
        "id": "g4", "language": "general", "level": "Intermédiaire",
        "question": "Quelle est la complexité de la recherche binaire (dichotomique) ?",
        "options": {"A": "O(n)", "B": "O(n²)", "C": "O(log n)", "D": "O(1)"},
        "correct": "C",
    },
    {
        "id": "g5", "language": "general", "level": "Intermédiaire",
        "question": "Quel algorithme de tri a la meilleure complexité en moyenne : O(n log n) ?",
        "options": {"A": "Tri à bulles", "B": "Tri par insertion", "C": "QuickSort", "D": "Tri par sélection"},
        "correct": "C",
    },
    {
        "id": "g6", "language": "general", "level": "Intermédiaire",
        "question": "En POO, quel principe permet à une classe fille d'hériter des méthodes de sa classe mère ?",
        "options": {"A": "Encapsulation", "B": "Polymorphisme", "C": "Abstraction", "D": "Héritage"},
        "correct": "D",
    },
    {
        "id": "g7", "language": "general", "level": "Avancé",
        "question": "Quel patron de conception garantit qu'une classe n'a qu'une seule instance ?",
        "options": {"A": "Factory", "B": "Observer", "C": "Decorator", "D": "Singleton"},
        "correct": "D",
    },
    {
        "id": "g8", "language": "general", "level": "Avancé",
        "question": "Dans un graphe, l'algorithme de Dijkstra permet de trouver :",
        "options": {
            "A": "Le cycle hamiltonien",
            "B": "Le plus court chemin entre deux sommets",
            "C": "L'arbre couvrant minimal",
            "D": "La composante fortement connexe",
        },
        "correct": "B",
    },
    {
        "id": "g9", "language": "general", "level": "Avancé",
        "question": "Quelle est la différence entre un processus et un thread ?",
        "options": {
            "A": "Un thread est plus lent qu'un processus",
            "B": "Les threads d'un même processus partagent la mémoire, pas les processus séparés",
            "C": "Un processus est une partie d'un thread",
            "D": "Il n'y a aucune différence",
        },
        "correct": "B",
    },
]

# ─── Python ───────────────────────────────────────────────────────────────────

PYTHON = [
    {
        "id": "py1", "language": "Python", "level": "Débutant",
        "question": "Quel est le résultat de : 5 // 2 en Python ?",
        "options": {"A": "2.5", "B": "2", "C": "3", "D": "1"},
        "correct": "B",
    },
    {
        "id": "py2", "language": "Python", "level": "Débutant",
        "question": "Quelle est la sortie de : print(type([1, 2, 3])) ?",
        "options": {"A": "<class 'tuple'>", "B": "<class 'array'>", "C": "<class 'list'>", "D": "<class 'dict'>"},
        "correct": "C",
    },
    {
        "id": "py3", "language": "Python", "level": "Débutant",
        "question": "Comment créer une liste vide en Python ?",
        "options": {"A": "list = {}", "B": "list = []", "C": "list = ()", "D": "list = <>"},
        "correct": "B",
    },
    {
        "id": "py4", "language": "Python", "level": "Intermédiaire",
        "question": "Qu'est-ce qu'un décorateur en Python ?",
        "options": {
            "A": "Un commentaire spécial",
            "B": "Une fonction qui modifie le comportement d'une autre fonction",
            "C": "Un type de variable",
            "D": "Une méthode de classe",
        },
        "correct": "B",
    },
    {
        "id": "py5", "language": "Python", "level": "Intermédiaire",
        "question": "Quelle est la sortie de : [x**2 for x in range(4)] ?",
        "options": {"A": "[1, 4, 9, 16]", "B": "[0, 1, 4, 9]", "C": "[0, 2, 4, 6]", "D": "[1, 2, 3, 4]"},
        "correct": "B",
    },
    {
        "id": "py6", "language": "Python", "level": "Intermédiaire",
        "question": "En Python, quel mot-clé permet de générer des valeurs une par une dans une fonction ?",
        "options": {"A": "return", "B": "break", "C": "yield", "D": "pass"},
        "correct": "C",
    },
    {
        "id": "py7", "language": "Python", "level": "Avancé",
        "question": "Que fait `__slots__` dans une classe Python ?",
        "options": {
            "A": "Définit les méthodes spéciales",
            "B": "Limite les attributs possibles et réduit la mémoire utilisée",
            "C": "Crée des propriétés en lecture seule",
            "D": "Empêche l'héritage",
        },
        "correct": "B",
    },
    {
        "id": "py8", "language": "Python", "level": "Avancé",
        "question": "Quel est l'usage principal du module `asyncio` en Python ?",
        "options": {
            "A": "Gérer les fichiers de configuration",
            "B": "Paralléliser les calculs sur plusieurs CPU",
            "C": "Écrire des programmes asynchrones avec coroutines",
            "D": "Accélérer les calculs matriciels",
        },
        "correct": "C",
    },
]

# ─── Java ─────────────────────────────────────────────────────────────────────

JAVA = [
    {
        "id": "jv1", "language": "Java", "level": "Débutant",
        "question": "Quel mot-clé déclare une constante en Java ?",
        "options": {"A": "const", "B": "static", "C": "final", "D": "immutable"},
        "correct": "C",
    },
    {
        "id": "jv2", "language": "Java", "level": "Débutant",
        "question": "Quelle est la méthode d'entrée principale d'un programme Java ?",
        "options": {
            "A": "public void start()",
            "B": "public static void main(String[] args)",
            "C": "int main()",
            "D": "void run()",
        },
        "correct": "B",
    },
    {
        "id": "jv3", "language": "Java", "level": "Débutant",
        "question": "En Java, comment afficher 'Bonjour' dans la console ?",
        "options": {
            "A": "print('Bonjour')",
            "B": "console.log('Bonjour')",
            "C": "System.out.println(\"Bonjour\")",
            "D": "echo 'Bonjour'",
        },
        "correct": "C",
    },
    {
        "id": "jv4", "language": "Java", "level": "Intermédiaire",
        "question": "Quelle interface Java permet à un objet d'être comparé à un autre de même type ?",
        "options": {"A": "Serializable", "B": "Comparable", "C": "Cloneable", "D": "Runnable"},
        "correct": "B",
    },
    {
        "id": "jv5", "language": "Java", "level": "Intermédiaire",
        "question": "Quelle est la différence entre `==` et `.equals()` en Java pour les String ?",
        "options": {
            "A": "Il n'y a aucune différence",
            "B": "`==` compare les références mémoire, `.equals()` compare les contenus",
            "C": "`.equals()` compare les références, `==` compare les contenus",
            "D": "`==` fonctionne uniquement pour les entiers",
        },
        "correct": "B",
    },
    {
        "id": "jv6", "language": "Java", "level": "Intermédiaire",
        "question": "En Java, qu'est-ce qu'une interface ?",
        "options": {
            "A": "Une classe avec des attributs uniquement",
            "B": "Un contrat définissant des méthodes sans implémentation (ou par défaut)",
            "C": "Une classe qui ne peut pas être instanciée car abstraite",
            "D": "Un type primitif spécial",
        },
        "correct": "B",
    },
    {
        "id": "jv7", "language": "Java", "level": "Avancé",
        "question": "Quelle annotation Java permet d'indiquer qu'une méthode remplace celle de la classe mère ?",
        "options": {"A": "@Override", "B": "@Deprecated", "C": "@SuppressWarnings", "D": "@Inherited"},
        "correct": "A",
    },
    {
        "id": "jv8", "language": "Java", "level": "Avancé",
        "question": "Dans le cadre du ramasse-miettes (GC) Java, que fait `System.gc()` ?",
        "options": {
            "A": "Force immédiatement le GC à libérer toute la mémoire",
            "B": "Suggère à la JVM de lancer le GC, sans garantie d'exécution immédiate",
            "C": "Désactive le GC temporairement",
            "D": "Libère uniquement les objets null",
        },
        "correct": "B",
    },
]

# ─── C++ ─────────────────────────────────────────────────────────────────────

CPP = [
    {
        "id": "cpp1", "language": "C++", "level": "Débutant",
        "question": "Comment déclarer un pointeur vers un entier en C++ ?",
        "options": {"A": "int &p;", "B": "int *p;", "C": "pointer int p;", "D": "ref int p;"},
        "correct": "B",
    },
    {
        "id": "cpp2", "language": "C++", "level": "Débutant",
        "question": "Quel est l'opérateur de sortie standard en C++ ?",
        "options": {"A": "printf()", "B": "print()", "C": "cout <<", "D": "System.out"},
        "correct": "C",
    },
    {
        "id": "cpp3", "language": "C++", "level": "Débutant",
        "question": "Quelle est la différence entre `new` et `malloc` en C++ ?",
        "options": {
            "A": "Ils sont identiques",
            "B": "`new` appelle le constructeur, `malloc` alloue juste de la mémoire",
            "C": "`malloc` est plus rapide que `new`",
            "D": "`new` est réservé aux tableaux",
        },
        "correct": "B",
    },
    {
        "id": "cpp4", "language": "C++", "level": "Intermédiaire",
        "question": "Qu'est-ce qu'une référence en C++ ?",
        "options": {
            "A": "Une copie d'une variable",
            "B": "Un alias (autre nom) pour une variable existante",
            "C": "Un pointeur vers un pointeur",
            "D": "Un type de donnée abstrait",
        },
        "correct": "B",
    },
    {
        "id": "cpp5", "language": "C++", "level": "Intermédiaire",
        "question": "Qu'est-ce que la surcharge d'opérateurs (operator overloading) en C++ ?",
        "options": {
            "A": "Utiliser un opérateur avec trop d'opérandes",
            "B": "Définir un comportement personnalisé pour un opérateur avec des objets",
            "C": "Supprimer un opérateur existant",
            "D": "Convertir un type en un autre",
        },
        "correct": "B",
    },
    {
        "id": "cpp6", "language": "C++", "level": "Intermédiaire",
        "question": "Que signifie `virtual` devant une méthode en C++ ?",
        "options": {
            "A": "La méthode ne peut pas être appelée",
            "B": "La méthode peut être redéfinie dans une classe dérivée (polymorphisme)",
            "C": "La méthode s'exécute plus vite",
            "D": "La méthode est privée",
        },
        "correct": "B",
    },
    {
        "id": "cpp7", "language": "C++", "level": "Avancé",
        "question": "Qu'est-ce qu'un `smart pointer` (`unique_ptr`) en C++11 ?",
        "options": {
            "A": "Un pointeur qui se déplace automatiquement en mémoire",
            "B": "Un pointeur qui libère automatiquement la mémoire quand il sort de portée",
            "C": "Un pointeur qui peut être partagé entre plusieurs threads",
            "D": "Un alias de `void*`",
        },
        "correct": "B",
    },
    {
        "id": "cpp8", "language": "C++", "level": "Avancé",
        "question": "Qu'est-ce qu'un template en C++ ?",
        "options": {
            "A": "Un fichier de configuration",
            "B": "Un mécanisme de programmation générique permettant d'écrire du code pour plusieurs types",
            "C": "Une classe abstraite",
            "D": "Un type de macro",
        },
        "correct": "B",
    },
]

# ─── C ────────────────────────────────────────────────────────────────────────

C_LANG = [
    {
        "id": "c1", "language": "C", "level": "Débutant",
        "question": "Comment déclare-t-on une variable entière en C ?",
        "options": {"A": "integer x;", "B": "int x;", "C": "var x = 0;", "D": "number x;"},
        "correct": "B",
    },
    {
        "id": "c2", "language": "C", "level": "Débutant",
        "question": "Quelle bibliothèque faut-il inclure pour utiliser printf() en C ?",
        "options": {"A": "#include <math.h>", "B": "#include <string.h>", "C": "#include <stdio.h>", "D": "#include <stdlib.h>"},
        "correct": "C",
    },
    {
        "id": "c3", "language": "C", "level": "Débutant",
        "question": "Qu'est-ce qu'un pointeur en C ?",
        "options": {
            "A": "Une variable qui stocke la valeur d'une autre variable",
            "B": "Une variable qui stocke l'adresse mémoire d'une autre variable",
            "C": "Un type de tableau dynamique",
            "D": "Une fonction retournant un entier",
        },
        "correct": "B",
    },
    {
        "id": "c4", "language": "C", "level": "Intermédiaire",
        "question": "Que fait `malloc(sizeof(int) * 10)` en C ?",
        "options": {
            "A": "Crée un tableau de 10 entiers sur la pile",
            "B": "Alloue dynamiquement de la mémoire pour 10 entiers sur le tas",
            "C": "Initialise 10 entiers à zéro",
            "D": "Libère la mémoire pour 10 entiers",
        },
        "correct": "B",
    },
    {
        "id": "c5", "language": "C", "level": "Intermédiaire",
        "question": "Quelle est la différence entre `++i` et `i++` en C ?",
        "options": {
            "A": "Il n'y a aucune différence",
            "B": "`++i` incrémente avant l'utilisation, `i++` incrémente après",
            "C": "`i++` incrémente avant, `++i` incrémente après",
            "D": "`++i` fonctionne uniquement avec les pointeurs",
        },
        "correct": "B",
    },
    {
        "id": "c6", "language": "C", "level": "Intermédiaire",
        "question": "Qu'est-ce qu'une structure (`struct`) en C ?",
        "options": {
            "A": "Un tableau de types différents",
            "B": "Un type défini par l'utilisateur regroupant des variables de types différents",
            "C": "Une classe sans méthodes",
            "D": "Un alias pour un type existant",
        },
        "correct": "B",
    },
    {
        "id": "c7", "language": "C", "level": "Avancé",
        "question": "Que se passe-t-il si on oublie de libérer la mémoire allouée avec `malloc` ?",
        "options": {
            "A": "Le programme plante immédiatement",
            "B": "Rien, C gère automatiquement la mémoire",
            "C": "Une fuite mémoire (memory leak) qui peut épuiser la RAM",
            "D": "La variable devient nulle automatiquement",
        },
        "correct": "C",
    },
    {
        "id": "c8", "language": "C", "level": "Avancé",
        "question": "Que fait `void *` en C ?",
        "options": {
            "A": "Un pointeur vers une fonction sans paramètres",
            "B": "Un pointeur générique pouvant pointer vers n'importe quel type",
            "C": "Un pointeur nul",
            "D": "Un tableau de caractères",
        },
        "correct": "B",
    },
]

# ─── JavaScript ──────────────────────────────────────────────────────────────

JAVASCRIPT = [
    {
        "id": "js1", "language": "JavaScript", "level": "Débutant",
        "question": "Quelle est la différence entre `let` et `var` en JavaScript ?",
        "options": {
            "A": "Il n'y a aucune différence",
            "B": "`let` a une portée de bloc, `var` a une portée de fonction",
            "C": "`var` est plus récent que `let`",
            "D": "`let` est réservé aux constantes",
        },
        "correct": "B",
    },
    {
        "id": "js2", "language": "JavaScript", "level": "Débutant",
        "question": "Que retourne `typeof null` en JavaScript ?",
        "options": {"A": "'null'", "B": "'undefined'", "C": "'object'", "D": "'boolean'"},
        "correct": "C",
    },
    {
        "id": "js3", "language": "JavaScript", "level": "Débutant",
        "question": "Comment déclarer une fonction fléchée en JavaScript ?",
        "options": {
            "A": "function => (x) { return x; }",
            "B": "const f = (x) => x;",
            "C": "arrow f(x) { return x; }",
            "D": "def f = (x) => x;",
        },
        "correct": "B",
    },
    {
        "id": "js4", "language": "JavaScript", "level": "Intermédiaire",
        "question": "Qu'est-ce qu'une Promesse (Promise) en JavaScript ?",
        "options": {
            "A": "Une variable qui ne peut pas changer",
            "B": "Un objet représentant l'achèvement ou l'échec d'une opération asynchrone",
            "C": "Une fonction qui s'exécute en boucle",
            "D": "Un type de tableau",
        },
        "correct": "B",
    },
    {
        "id": "js5", "language": "JavaScript", "level": "Intermédiaire",
        "question": "Que fait `Array.prototype.map()` ?",
        "options": {
            "A": "Filtre les éléments selon une condition",
            "B": "Crée un nouveau tableau en appliquant une fonction à chaque élément",
            "C": "Trie le tableau",
            "D": "Fusionne deux tableaux",
        },
        "correct": "B",
    },
    {
        "id": "js6", "language": "JavaScript", "level": "Intermédiaire",
        "question": "Qu'est-ce que le 'hoisting' en JavaScript ?",
        "options": {
            "A": "Une méthode pour copier des objets",
            "B": "Le déplacement des déclarations de variables/fonctions en haut de leur portée",
            "C": "Une technique d'optimisation du moteur V8",
            "D": "L'héritage prototypal",
        },
        "correct": "B",
    },
    {
        "id": "js7", "language": "JavaScript", "level": "Avancé",
        "question": "Qu'est-ce que la fermeture (closure) en JavaScript ?",
        "options": {
            "A": "Une façon de fermer une connexion HTTP",
            "B": "Une fonction qui a accès aux variables de sa portée parente même après l'exécution de celle-ci",
            "C": "Un opérateur qui termine une boucle",
            "D": "Un pattern pour créer des classes",
        },
        "correct": "B",
    },
    {
        "id": "js8", "language": "JavaScript", "level": "Avancé",
        "question": "Quelle est la différence entre `==` et `===` en JavaScript ?",
        "options": {
            "A": "Il n'y a aucune différence",
            "B": "`===` est plus lent que `==`",
            "C": "`==` compare avec conversion de type, `===` compare sans conversion (type + valeur)",
            "D": "`==` ne fonctionne qu'avec les nombres",
        },
        "correct": "C",
    },
]

# ─── Index principal ──────────────────────────────────────────────────────────

ALL_BY_LANGUAGE = {
    "Python":     PYTHON,
    "Java":       JAVA,
    "C++":        CPP,
    "C":          C_LANG,
    "JavaScript": JAVASCRIPT,
}

SUPPORTED_LANGUAGES = list(ALL_BY_LANGUAGE.keys())

# Nombre de questions à tirer par session
N_GENERAL  = 3   # questions générales
N_SPECIFIC = 5   # questions spécifiques au langage
