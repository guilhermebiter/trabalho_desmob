// app.tsx — Expo Go (TypeScript) — “Produtos Mais Baratos”
// Dependências que você deve instalar no projeto (uma vez):
//   npx expo install react-native-safe-area-context react-native-screens
//   npm i @react-navigation/native @react-navigation/native-stack
//   npx expo install react-native-gesture-handler
// Dica: garanta que "jsx": "react-jsx" e "strict": true no tsconfig.json.

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Platform,
  Pressable,
  SafeAreaView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { NavigationContainer, RouteProp } from "@react-navigation/native";
import {
  createNativeStackNavigator,
  NativeStackScreenProps,
} from "@react-navigation/native-stack";

/** ------------ Tipos ------------ **/
type Product = {
  id: string;
  name: string;
  price: number; // em R$
  store: string;
  rating: number; // 0..5
  category: "Mercado" | "Eletrônicos" | "Casa" | "Higiene" | "Bebê";
};

type RootStackParamList = {
  Home: undefined;
  Detalhes: { product: Product };
};

/** ------------ Mock de API (useEffect com cleanup) ------------ **/
function fakeFetchProducts(signal?: AbortSignal): Promise<Product[]> {
  // Simula latência
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      const data: Product[] = [
        { id: "1", name: "Arroz 5kg OuroBom", price: 22.9, store: "Mercadão Zé", rating: 4.4, category: "Mercado" },
        { id: "2", name: "Feijão Carioca 1kg", price: 6.49, store: "Mix Econômico", rating: 4.2, category: "Mercado" },
        { id: "3", name: "Sabonete Neutro 90g", price: 1.99, store: "Farm+ Popular", rating: 4.0, category: "Higiene" },
        { id: "4", name: "Detergente 500ml", price: 2.49, store: "Casa&Cia", rating: 4.1, category: "Casa" },
        { id: "5", name: "Fralda Tam. M (20un)", price: 25.9, store: "BabyBarato", rating: 4.5, category: "Bebê" },
        { id: "6", name: "Café Torrado 500g", price: 12.5, store: "Mix Econômico", rating: 4.3, category: "Mercado" },
        { id: "7", name: "Fone Bluetooth", price: 49.9, store: "TecX", rating: 3.9, category: "Eletrônicos" },
        { id: "8", name: "Pano Microfibra", price: 3.49, store: "Casa&Cia", rating: 4.2, category: "Casa" },
        { id: "9", name: "Shampoo 350ml", price: 9.9, store: "Farm+ Popular", rating: 4.1, category: "Higiene" },
        { id: "10", name: "Açúcar 1kg", price: 3.19, store: "Mercadão Zé", rating: 4.0, category: "Mercado" },
      ];
      resolve(data);
    }, 850);

    signal?.addEventListener("abort", () => {
      clearTimeout(timer);
      reject(new DOMException("Aborted", "AbortError"));
    });
  });
}

/** ------------ Componentes Reutilizáveis ------------ **/
const Header: React.FC<{ title: string; subtitle?: string }> = ({ title, subtitle }) => (
  <View style={styles.header}>
    <Text style={styles.headerTitle}>{title}</Text>
    {!!subtitle && <Text style={styles.headerSubtitle}>{subtitle}</Text>}
  </View>
);

const Chip: React.FC<{ label: string; selected?: boolean; onPress?: () => void }> = ({
  label,
  selected,
  onPress,
}) => (
  <Pressable
    onPress={onPress}
    style={[
      styles.chip,
      selected ? styles.chipSelected : null,
    ]}
  >
    <Text style={[styles.chipText, selected ? styles.chipTextSelected : null]}>{label}</Text>
  </Pressable>
);

const ProductCard: React.FC<{
  item: Product;
  onPress: () => void;
}> = ({ item, onPress }) => {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.card, pressed && styles.cardPressed]}>
      <View style={{ flex: 1 }}>
        <Text style={styles.cardTitle} numberOfLines={1}>{item.name}</Text>
        <Text style={styles.cardSubtitle} numberOfLines={1}>
          {item.store} • {item.category} • ⭐ {item.rating.toFixed(1)}
        </Text>
        <Text style={styles.cardPrice}>R$ {item.price.toFixed(2)}</Text>
      </View>
      <View style={styles.badge}>
        <Text style={styles.badgeText}>Barato</Text>
      </View>
    </Pressable>
  );
};

/** ------------ Tela Home (useEffect + useRef + Navegação) ------------ **/
type HomeProps = NativeStackScreenProps<RootStackParamList, "Home">;

const HomeScreen: React.FC<HomeProps> = ({ navigation }) => {
  const [loading, setLoading] = useState(true);
  const [all, setAll] = useState<Product[]>([]);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<undefined | Product["category"]>(undefined);

  const inputRef = useRef<TextInput>(null);            // useRef para focar o campo
  const priceTimerRef = useRef<NodeJS.Timer | null>(null); // useRef para armazenar intervalo (não re-renderiza)

  // Buscar dados (efeito com cleanup via AbortController)
  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    fakeFetchProducts(controller.signal)
      .then((data) => setAll(data))
      .finally(() => setLoading(false));

    return () => controller.abort();
  }, []);

  // Simular variações de preço periódicas (efeito com cleanup)
  useEffect(() => {
    if (all.length === 0) return;

    priceTimerRef.current && clearInterval(priceTimerRef.current);
    priceTimerRef.current = setInterval(() => {
      // flutuação leve de preço, não reativa a cada tecla (mantém performance)
      setAll((prev) =>
        prev.map((p) => {
          const delta = (Math.random() - 0.5) * 0.3; // ~±0,30
          const newPrice = Math.max(0.99, Number((p.price + delta).toFixed(2)));
          return { ...p, price: newPrice };
        })
      );
    }, 6000);

    return () => {
      if (priceTimerRef.current) clearInterval(priceTimerRef.current);
    };
  }, [all.length]);

  // Lista filtrada + ordenada por preço (mais barato primeiro)
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return all
      .filter((p) => (category ? p.category === category : true))
      .filter((p) => (q ? `${p.name} ${p.store}`.toLowerCase().includes(q) : true))
      .sort((a, b) => a.price - b.price);
  }, [all, query, category]);

  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar barStyle={Platform.OS === "ios" ? "dark-content" : "light-content"} />
      <Header title="Produtos Mais Baratos" subtitle="Busque e compare preços em tempo real (simulado)" />

      {/* Barra de busca com focus via useRef */}
      <View style={styles.searchRow}>
        <TextInput
          ref={inputRef}
          placeholder="Buscar por produto, loja..."
          placeholderTextColor="#8b8b8b"
          value={query}
          onChangeText={setQuery}
          style={styles.input}
          returnKeyType="search"
          onSubmitEditing={() => {
            // Não dispara render extra por usar estado já controlado
          }}
        />
        <Pressable style={styles.btn} onPress={() => inputRef.current?.focus()}>
          <Text style={styles.btnText}>Focar</Text>
        </Pressable>
        <Pressable style={[styles.btn, styles.btnGhost]} onPress={() => setQuery("")}>
          <Text style={[styles.btnText, styles.btnTextGhost]}>Limpar</Text>
        </Pressable>
      </View>

      {/* Filtros simples de categoria */}
      <View style={styles.chipRow}>
        {(["Todos", "Mercado", "Eletrônicos", "Casa", "Higiene", "Bebê"] as const).map((label) => {
          const cat = label === "Todos" ? undefined : (label as Product["category"]);
          return (
            <Chip
              key={label}
              label={label}
              selected={category === cat}
              onPress={() => setCategory(cat)}
            />
          );
        })}
      </View>

      {/* Lista */}
      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" />
          <Text style={styles.muted}>Carregando melhores ofertas…</Text>
        </View>
      ) : (
        <FlatList
          data={filtered}
          keyExtractor={(item) => item.id}
          contentContainerStyle={filtered.length === 0 ? styles.flexGrow : undefined}
          ListEmptyComponent={
            <View style={styles.center}>
              <Text style={styles.muted}>Nada encontrado. Tente outros termos.</Text>
            </View>
          }
          renderItem={({ item }) => (
            <ProductCard
              item={item}
              onPress={() => navigation.navigate("Detalhes", { product: item })}
            />
          )}
        />
      )}
    </SafeAreaView>
  );
};

/** ------------ Tela Detalhes ------------ **/
type DetalhesRoute = RouteProp<RootStackParamList, "Detalhes">;
type DetalhesProps = { route: DetalhesRoute };

const DetalhesScreen: React.FC<DetalhesProps> = ({ route }) => {
  const { product } = route.params;

  return (
    <SafeAreaView style={styles.safe}>
      <Header title="Detalhes do Produto" subtitle="Compare, decida e economize" />

      <View style={styles.detailsCard}>
        <Text style={styles.detailsTitle}>{product.name}</Text>
        <Text style={styles.detailsLine}>Loja: <Text style={styles.detailsStrong}>{product.store}</Text></Text>
        <Text style={styles.detailsLine}>Categoria: <Text style={styles.detailsStrong}>{product.category}</Text></Text>
        <Text style={styles.detailsLine}>Avaliação: ⭐ {product.rating.toFixed(1)}</Text>
        <Text style={styles.detailsPrice}>R$ {product.price.toFixed(2)}</Text>
        <Text style={styles.detailsHint}>
          Dica: preços podem variar ao longo do dia. Verifique disponibilidade e condições de entrega.
        </Text>
      </View>
    </SafeAreaView>
  );
};

/** ------------ Navegação ------------ **/
const Stack = createNativeStackNavigator<RootStackParamList>();

const App: React.FC = () => {
  return (
    <NavigationContainer>
      <Stack.Navigator
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: "#0B0B0C" },
        }}
      >
        <Stack.Screen name="Home" component={HomeScreen} />
        <Stack.Screen name="Detalhes" component={DetalhesScreen} />
      </Stack.Navigator>
    </NavigationContainer>
  );
};

export default App;

/** ------------ Estilos ------------ **/
const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: "#0B0B0C",
  },
  header: {
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 12,
  },
  headerTitle: {
    color: "#FFFFFF",
    fontSize: 22,
    fontWeight: "700",
  },
  headerSubtitle: {
    color: "#A6A6A6",
    marginTop: 4,
  },
  searchRow: {
    flexDirection: "row",
    gap: 8,
    paddingHorizontal: 16,
    paddingBottom: 8,
  },
  input: {
    flex: 1,
    height: 44,
    borderRadius: 12,
    backgroundColor: "#18191B",
    paddingHorizontal: 12,
    color: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#2A2B2E",
  },
  btn: {
    height: 44,
    paddingHorizontal: 14,
    borderRadius: 12,
    backgroundColor: "#4F46E5",
    alignItems: "center",
    justifyContent: "center",
  },
  btnText: {
    color: "#FFFFFF",
    fontWeight: "600",
  },
  btnGhost: {
    backgroundColor: "transparent",
    borderWidth: 1,
    borderColor: "#3A3B3F",
  },
  btnTextGhost: {
    color: "#E1E1E1",
  },
  chipRow: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: "#161719",
    borderWidth: 1,
    borderColor: "#2A2B2E",
  },
  chipSelected: {
    backgroundColor: "#1F2937",
    borderColor: "#4F46E5",
  },
  chipText: {
    color: "#CFCFCF",
    fontSize: 13,
  },
  chipTextSelected: {
    color: "#FFFFFF",
    fontWeight: "700",
  },
  card: {
    marginHorizontal: 16,
    marginVertical: 6,
    padding: 14,
    borderRadius: 16,
    backgroundColor: "#121315",
    borderWidth: 1,
    borderColor: "#24262A",
    flexDirection: "row",
    gap: 12,
    alignItems: "center",
  },
  cardPressed: {
    opacity: 0.85,
    borderColor: "#363941",
  },
  cardTitle: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "700",
  },
  cardSubtitle: {
    color: "#A6A6A6",
    marginTop: 2,
  },
  cardPrice: {
    color: "#22C55E",
    fontSize: 16,
    fontWeight: "700",
    marginTop: 6,
  },
  badge: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: "#083C2B",
    borderWidth: 1,
    borderColor: "#14532D",
  },
  badgeText: {
    color: "#22C55E",
    fontWeight: "700",
    fontSize: 12,
  },
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
  },
  muted: {
    color: "#9A9A9A",
  },
  flexGrow: {
    flexGrow: 1,
    justifyContent: "center",
    padding: 24,
  },
  detailsCard: {
    margin: 16,
    padding: 16,
    borderRadius: 16,
    backgroundColor: "#121315",
    borderWidth: 1,
    borderColor: "#24262A",
  },
  detailsTitle: {
    fontSize: 18,
    fontWeight: "800",
    color: "#FFFFFF",
    marginBottom: 8,
  },
  detailsLine: {
    color: "#CFCFCF",
    marginBottom: 6,
  },
  detailsStrong: {
    color: "#FFFFFF",
    fontWeight: "700",
  },
  detailsPrice: {
    marginTop: 10,
    color: "#22C55E",
    fontSize: 20,
    fontWeight: "800",
  },
  detailsHint: {
    color: "#A6A6A6",
    marginTop: 10,
  },
});
