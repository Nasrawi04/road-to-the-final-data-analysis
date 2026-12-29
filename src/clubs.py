"""One name for each club. The sources spell the same club in different ways."""
import re, unicodedata
NAMES = {
 "ENG": {"Brighton & Hove Albion": "Brighton", "Tottenham Hotspur": "Tottenham", "Wolverhampton Wanderers": "Wolves", "West Ham United": "West Ham"},
 "ESP": {"Atlético de Madrid": "Atlético Madrid", "RCD Espanyol": "Espanyol", "Real Madrid C.F.": "Real Madrid",
         "Real Racing Club de Santander": "Racing Santander", "Club Atlético de Madrid": "Atlético Madrid", "FC Barcelona": "Barcelona", "Deportivo La Coruña": "Deportivo", "RC Deportivo La Coruña": "Deportivo", "CD Alavés": "Alavés", "Deportivo Alavés": "Alavés",
         "Espanyol Barcelona": "Espanyol", "RCD Espanyol de Barcelona": "Espanyol", "Rayo Vallecano de Madrid": "Rayo Vallecano", "RC Celta": "Celta Vigo", "RC Celta de Vigo": "Celta Vigo", "Real Betis Balompié": "Real Betis",
         "Real Sociedad de Fútbol": "Real Sociedad", "RCD Mallorca": "Mallorca", "Athletic Club": "Athletic Bilbao"},
 "GER": {"1. FC Heidenheim 1846": "Heidenheim", "Borussia M'gladbach": "Borussia Mönchengladbach", "FC St. Pauli 1910": "St. Pauli", "SpVgg Greuther Fürth 1903": "SpVgg Greuther Fürth", "VfL Wolfsburg": "Wolfsburg",
         "FC Bayern München": "Bayern Munich", "Bayern München": "Bayern Munich", "Bayer 04 Leverkusen": "Bayer Leverkusen", "Bor. Mönchengladbach": "Borussia Mönchengladbach", "1899 Hoffenheim": "Hoffenheim", "TSG 1899 Hoffenheim": "Hoffenheim",
         "FC Schalke 04": "Schalke 04", "SV Werder Bremen": "Werder Bremen", "1. FC Union Berlin": "Union Berlin", "Hertha BSC": "Hertha Berlin"},
 "ITA": {"Milan": "AC Milan", "Cagliari Calcio": "Cagliari", "US Cremonese": "Cremonese", "Genoa CFC": "Genoa", "US Lecce": "Lecce", "UC Sampdoria": "Sampdoria", "Udinese Calcio": "Udinese",
         "FC Internazionale Milano": "Inter Milan", "Inter": "Inter Milan", "Atalanta BC": "Atalanta", "Lazio Roma": "Lazio", "SS Lazio": "Lazio", "AS Roma": "Roma", "SSC Napoli": "Napoli", "Bologna FC 1909": "Bologna", "ACF Fiorentina": "Fiorentina",
         "Parma Calcio 1913": "Parma", "US Sassuolo Calcio": "Sassuolo", "Sassuolo Calcio": "Sassuolo", "Como 1907": "Como"},
 "FRA": {"AJ Auxerre": "Auxerre", "Stade Brestois": "Brest", "Le Havre AC": "Le Havre",
         "Paris FC": "Paris FC", "AS Monaco": "Monaco", "Olympique de Marseille": "Marseille", "Olympique Marseille": "Marseille", "Olympique Lyonnais": "Lyon", "Lille OSC": "Lille", "Racing Club de Lens": "Lens", "RC Lens": "Lens", "Stade Rennais FC 1901": "Rennes", "Stade Rennais": "Rennes",
         "RC Strasbourg Alsace": "Strasbourg", "RC Strasbourg": "Strasbourg", "Stade Brestois 29": "Brest", "OGC Nice": "Nice", "Montpellier HSC": "Montpellier", "ES Troyes AC": "Troyes", "ESTAC Troyes": "Troyes", "Girondins Bordeaux": "Bordeaux"},
 "NED": {"AFC Ajax": "Ajax", "AZ": "AZ Alkmaar", "PSV": "PSV Eindhoven", "Feyenoord Rotterdam": "Feyenoord", "FC Twente '65": "Twente", "FC Twente": "Twente", "NEC": "NEC Nijmegen", "sc Heerenveen": "Heerenveen", "SC Heerenveen": "Heerenveen",
         "SBV Vitesse": "Vitesse", "Willem II Tilburg": "Willem II", "SC Cambuur-Leeuwarden": "SC Cambuur"},
 "POR": {"SL Benfica": "Benfica", "Sport Lisboa e Benfica": "Benfica", "FC Porto": "Porto", "Sporting Clube de Portugal": "Sporting CP", "Sporting Clube de Braga": "Braga", "Sporting Braga": "Braga", "GD Estoril Praia": "GD Estoril"},
 "TUR": {"Galatasaray SK": "Galatasaray", "İstanbul Başakşehir": "Başakşehir", "Aytemiz Alanyaspor": "Alanyaspor", "Atiker Konyaspor": "Konyaspor", "Gazişehir Gaziantep FK": "Gaziantep FK", "Gençlerbirligi": "Gençlerbirliği", "Kasimpasa": "Kasımpaşa", "Kasımpaşa SK": "Kasımpaşa"},
 "GRE": {"AEK": "AEK Athens", "AEK Athen": "AEK Athens", "Olympiakos Piraeus": "Olympiacos", "PAE Olympiakos SFP": "Olympiacos", "PAOK Saloniki": "PAOK", "Aris Saloniki": "Aris Thessaloniki", "AE Kifisias": "Kifisia", "OFI Heraklion": "OFI", "Volos NFC": "Volos"},
 "SCO": {"Saint Johnstone": "St. Johnstone"},
 "BEL": {"Club Brugge KV": "Club Brugge", "Royale Union Saint-Gilloise": "Union Saint-Gilloise", "KRC Genk": "Genk", "KAA Gent": "Gent", "RSC Anderlecht": "Anderlecht", "Royal Antwerp": "Antwerp"},
 "CZE": {"AC Sparta Praha": "Sparta Prague", "SK Slavia Praha": "Slavia Prague", "Slavia Praha": "Slavia Prague"},
 "AUT": {"FC Red Bull Salzburg": "RB Salzburg", "SK Sturm Graz": "Sturm Graz"}, "AZE": {"Qarabağ Ağdam FK": "Qarabağ", "Qarabağ FK": "Qarabağ", "Sabah FK": "Sabah"},
 "CRO": {"GNK Dinamo Zagreb": "Dinamo Zagreb"}, "CYP": {"APOEL Nikosia": "APOEL", "Pafos": "Pafos", "Paphos": "Pafos"}, "DEN": {"FC København": "Copenhagen"},
 "NOR": {"FK Bodø/Glimt": "Bodø/Glimt", "Viking FK": "Viking"}, "ROU": {"FC Steaua Bucureşti": "FCSB"}, "SRB": {"FK Crvena Zvezda": "Red Star Belgrade", "Crvena Zvezda": "Red Star Belgrade"},
 "SVK": {"ŠK Slovan Bratislava": "Slovan Bratislava"}, "UKR": {"FK Shakhtar Donetsk": "Shakhtar Donetsk", "Dinamo Kiev": "Dynamo Kyiv"}, "SUI": {"BSC Young Boys": "Young Boys", "FC Basel 1893": "Basel"},
 "KAZ": {"FK Kairat": "Kairat", "FK Astana": "Astana"}, "BUL": {"PFC Ludogorets Razgrad": "Ludogorets"}, "RUS": {"CSKA Moskva": "CSKA Moscow", "Lokomotiv Moskva": "Lokomotiv Moscow", "Spartak Moskva": "Spartak Moscow", "Zenit St. Petersburg": "Zenit"},
 "HUN": {"Ferencvárosi TC": "Ferencváros"}, "KOS": {"Drita Gjilan": "KF Drita"}, "SWE": {"Malmö FF": "Malmö"},
}
def club(name, country):
    """(name, country). Monaco plays in the French league."""
    country = "FRA" if country == "MCO" else country
    name = name.strip()
    table = NAMES.get(country, {})
    if name in table: return table[name], country
    short = re.sub(r"^AFC | (A?FC|CF)$", "", name)
    return table.get(short, short), country

def plain(name):
    """Letters only, to spot two spellings of one club."""
    for a, b in {"ø": "o", "ı": "i", "ß": "ss", "ł": "l", "đ": "d"}.items(): name = name.lower().replace(a, b)
    return re.sub(r"[^a-z]", "", unicodedata.normalize("NFKD", name).encode("ascii", "ignore").decode())
